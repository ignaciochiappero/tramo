/**
 * Single-pass CRT tube shader (WebGL2).
 *
 * Order of operations, following the signal path of a real set:
 * tube geometry (barrel) > sync faults (roll, tear, jitter, head switching) >
 * picture (luma sharp, chroma smeared right, convergence error) > halation >
 * raster (scanlines, aperture grille) > signal noise (snow, static, hum, flicker) >
 * glass (mask, vignette).
 */

export const CRT_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec2 aUv;
out vec2 vUv;
void main() {
	vUv = aUv;
	gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const CRT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSource;
uniform vec2 uRes;
uniform float uFrame;
uniform float uSeed;

uniform float uDistort;
uniform float uZoom;
uniform float uCorner;
uniform float uVignette;
uniform float uScan;
uniform float uScanLines;
uniform float uMask;
uniform float uBleed;
uniform float uBloom;
uniform float uAberr;
uniform float uNoise;
uniform float uHum;
uniform float uFlicker;
uniform float uRoll;
uniform float uTear;
uniform float uStatic;
uniform float uDrop;
uniform float uHead;
uniform float uJitter;
uniform vec2 uPower;
uniform float uGlow;
uniform float uBright;
uniform vec3 uTint;

const float TAU = 6.28318530718;

float hash11(float p) {
	p = fract(p * 0.1031);
	p *= p + 33.33;
	p *= p + p;
	return fract(p);
}

float hash21(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

float luma(vec3 c) {
	return dot(c, vec3(0.299, 0.587, 0.114));
}

// p is in top-down picture coordinates (0,0 = top left). The source texture is
// uploaded so that its v axis points up, hence the flip.
vec3 src(vec2 p, float lod) {
	if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) {
		return vec3(0.0);
	}
	return textureLod(uSource, vec2(p.x, 1.0 - p.y), lod).rgb;
}

float roundBox(vec2 q, vec2 halfSize, float r) {
	vec2 d = abs(q) - halfSize + r;
	return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

void main() {
	vec2 screen = vec2(vUv.x, 1.0 - vUv.y);
	float aspect = uRes.x / uRes.y;

	// --- Tube geometry: the glass bulges, the raster follows it. ---
	vec2 c = (screen * 2.0 - 1.0) / uZoom;
	vec2 tube = c * vec2(1.0 + c.y * c.y * uDistort * 0.72, 1.0 + c.x * c.x * uDistort);
	vec2 p = tube * 0.5 + 0.5;

	// --- Power on / off: the raster collapses to a line, then to a dot. ---
	vec2 pw = max(uPower, vec2(0.0005));
	vec2 pc = (p - 0.5) / pw + 0.5;
	float inRaster = step(0.0, pc.x) * step(pc.x, 1.0) * step(0.0, pc.y) * step(pc.y, 1.0);
	float squeeze = 1.0 - min(pw.x, pw.y);

	// --- Sync faults. ---
	vec2 uv = pc;
	float row = floor(uv.y * uRes.y);

	// Vertical hold: the picture rolls, the blanking bar travels with the seam.
	float rolled = uv.y + uRoll;
	float seam = abs(fract(rolled + 0.5) - 0.5);
	float blank = smoothstep(0.045, 0.02, seam) * step(0.0005, abs(uRoll));
	uv.y = fract(rolled);

	// Horizontal tearing: a few bands slide sideways, with flagging near the top.
	float tearChroma = 0.0;
	for (int i = 0; i < 3; i++) {
		float fi = float(i);
		float centre = hash11(uSeed * 7.31 + fi * 17.0 + 1.0);
		float halfH = 0.015 + 0.07 * hash11(uSeed * 3.17 + fi * 31.0 + 2.0);
		float band = smoothstep(halfH, halfH * 0.35, abs(uv.y - centre));
		float shift = (hash11(uSeed * 5.13 + fi * 7.0 + 3.0) - 0.5) * 0.34;
		uv.x += shift * uTear * band;
		tearChroma += band * uTear;
	}
	uv.x += uTear * 0.012 * sin(uv.y * 38.0 + uFrame * 0.9) * smoothstep(0.35, 0.0, uv.y);

	// Line jitter (weak sync): every raster line lands a little off.
	uv.x += (hash21(vec2(row, uFrame * 1.37 + uSeed)) - 0.5) * uJitter / uRes.x;

	// Head switching noise: the last lines of a tape field are skewed and noisy.
	float head = smoothstep(0.976, 0.992, uv.y) * uHead;
	uv.x += head * (0.03 + 0.05 * hash21(vec2(row * 0.37, uFrame)));

	// --- Picture. ---
	vec2 px = 1.0 / uRes;
	float edge = dot(tube, tube) * 0.5;
	vec2 ab = tube * px * uAberr * (0.35 + edge) + vec2(tearChroma * 0.004, 0.0);

	vec3 sharp;
	sharp.r = src(uv + ab, 0.0).r;
	sharp.g = src(uv, 0.0).g;
	sharp.b = src(uv - ab, 0.0).b;

	// Chroma has far less bandwidth than luma: it lags behind and smears to the right.
	vec3 smear = vec3(0.0);
	float wsum = 0.0;
	for (int i = 0; i < 6; i++) {
		float fi = float(i);
		float w = exp(-fi * 0.55);
		smear += src(uv - vec2(px.x * uBleed * (0.35 + fi * 0.55), 0.0), 1.0) * w;
		wsum += w;
	}
	smear /= wsum;
	float bleedMix = clamp(uBleed / 3.0, 0.0, 1.0);
	float y0 = luma(sharp);
	vec3 chroma = mix(sharp - vec3(y0), smear - vec3(luma(smear)), bleedMix);
	vec3 col = vec3(y0) + chroma;

	// Halation: light scatters inside the glass, bright areas glow outwards.
	vec3 halo = src(uv, 3.5) * 0.45 + src(uv, 5.0) * 0.35 + src(uv, 6.5) * 0.2;
	col += max(halo - col, vec3(0.0)) * uBloom * 1.7;

	// Colour drop-out: the chroma carrier is lost for a moment.
	col = mix(col, vec3(luma(col)), uDrop);

	// --- Signal noise. ---
	float snowCell = hash21(floor(screen * uRes / 2.0) + vec2(uFrame * 31.0, uFrame * 17.0));
	col += (snowCell - 0.5) * uNoise * (0.6 + 0.8 * (1.0 - luma(col)));

	float rowNoise = hash21(vec2(floor(screen.y * uRes.y / 3.0), uFrame * 3.1 + uSeed));
	float grain = hash21(floor(screen * uRes / 3.0) + vec2(uFrame * 13.0, uFrame * 7.0));
	vec3 staticCol = vec3(mix(grain, rowNoise, 0.28)) * vec3(0.92, 0.95, 1.0);
	col = mix(col, staticCol, uStatic);
	col = mix(col, vec3(grain) * 0.9, head * 0.65);
	col = mix(col, vec3(0.02 + grain * 0.05), blank);

	// Mains hum: a soft, wide bar drifts slowly up the picture.
	float humBar = 0.5 + 0.5 * sin(TAU * (screen.y * 0.9 - uFrame / 420.0));
	col *= 1.0 - uHum * smoothstep(0.55, 1.0, humBar);

	// --- Raster. ---
	float lum = luma(col);
	float line = 0.5 + 0.5 * cos(TAU * p.y * uScanLines);
	float depth = uScan * (1.0 - 0.7 * smoothstep(0.25, 1.0, lum));
	col *= mix(1.0, line, depth) * (1.0 + depth * 0.55);

	// Interlace: alternate lines trade a little brightness every field.
	float field = mod(floor(p.y * uScanLines) + uFrame, 2.0);
	col *= 1.0 - uFlicker * 0.35 * field;
	col *= 1.0 + uFlicker * (hash11(uFrame * 0.731 + 4.0) - 0.5);

	// Aperture grille: vertical RGB phosphor stripes.
	float stripe = mod(floor(gl_FragCoord.x), 3.0);
	vec3 grille = stripe < 0.5 ? vec3(1.0, 0.72, 0.72) : (stripe < 1.5 ? vec3(0.72, 1.0, 0.72) : vec3(0.72, 0.72, 1.0));
	col *= mix(vec3(1.0), grille * 1.22, uMask);

	col *= uTint * uBright;

	// Collapsed raster: all the beam energy lands on a line, then on a dot.
	col *= inRaster * (1.0 + squeeze * 2.2);
	float lineGlow = exp(-abs(tube.y) / (0.006 + pw.y * 0.35)) * exp(-pow(abs(tube.x) / (0.02 + pw.x * 1.1), 2.0));
	col += uGlow * lineGlow * vec3(1.0, 0.96, 0.92);

	// --- Glass. ---
	vec2 q = tube * vec2(aspect, 1.0);
	float d = roundBox(q, vec2(aspect, 1.0), uCorner * 2.0);
	float inside = smoothstep(0.0, -0.012, d);
	float rim = smoothstep(-0.085, 0.0, d);
	col *= inside * (1.0 - uVignette * rim * rim);
	col *= 1.0 - uVignette * 0.35 * pow(length(tube * vec2(0.82, 1.0)) / 1.3, 3.0);

	fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
