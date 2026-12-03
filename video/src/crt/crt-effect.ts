import { createEffect, type InteractivitySchema } from "remotion";
import type { CrtParams } from "./params";
import { CRT_FS, CRT_VS } from "./shader";

type CrtEffectParams = CrtParams & {
  /** Frame number: drives every time-varying part of the signal noise. */
  readonly frame: number;
};

const UNIFORMS = [
  "uSource",
  "uRes",
  "uFrame",
  "uSeed",
  "uDistort",
  "uZoom",
  "uCorner",
  "uVignette",
  "uScan",
  "uScanLines",
  "uMask",
  "uBleed",
  "uBloom",
  "uAberr",
  "uNoise",
  "uHum",
  "uFlicker",
  "uRoll",
  "uTear",
  "uStatic",
  "uDrop",
  "uHead",
  "uJitter",
  "uPower",
  "uGlow",
  "uBright",
  "uTint",
] as const;

type UniformName = (typeof UNIFORMS)[number];

type CrtState = {
  readonly gl: WebGL2RenderingContext;
  readonly program: WebGLProgram;
  readonly vao: WebGLVertexArrayObject;
  readonly vbo: WebGLBuffer;
  readonly texture: WebGLTexture;
  readonly uniforms: Record<UniformName, WebGLUniformLocation | null>;
};

const compile = (
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader => {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("crt(): could not create a shader");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`crt(): shader compile failed: ${log ?? "(no log)"}`);
  }
  return shader;
};

const setup = (target: HTMLCanvasElement): CrtState => {
  const gl = target.getContext("webgl2", {
    premultipliedAlpha: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) {
    throw new Error(
      "crt(): WebGL2 is not available. Render with --gl=angle (see remotion.config.ts).",
    );
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const vs = compile(gl, gl.VERTEX_SHADER, CRT_VS);
  const fs = compile(gl, gl.FRAGMENT_SHADER, CRT_FS);
  const program = gl.createProgram();
  if (!program) {
    throw new Error("crt(): could not create a program");
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    throw new Error(`crt(): program link failed: ${log ?? "(no log)"}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const texture = gl.createTexture();
  if (!vao || !vbo || !texture) {
    throw new Error("crt(): could not allocate GL objects");
  }

  // Fullscreen quad as a triangle strip: position (xy), uv.
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, 1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
  gl.bindVertexArray(null);

  // Trilinear filtering: halation and chroma bleed read from the mip chain.
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);

  const uniforms = {} as Record<UniformName, WebGLUniformLocation | null>;
  for (const name of UNIFORMS) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  return { gl, program, vao, vbo, texture, uniforms };
};

const round = (n: number) => Math.round(n * 10000) / 10000;

const KEY_ORDER: ReadonlyArray<keyof CrtEffectParams> = [
  "frame",
  "seed",
  "distortion",
  "zoom",
  "corner",
  "vignette",
  "scanline",
  "scanlines",
  "mask",
  "chromaBleed",
  "bloom",
  "aberration",
  "noise",
  "hum",
  "flicker",
  "roll",
  "tear",
  "staticAmount",
  "colorDrop",
  "headSwitch",
  "jitter",
  "powerX",
  "powerY",
  "glow",
  "brightness",
  "tintR",
  "tintG",
  "tintB",
];

const schema = {} as const satisfies InteractivitySchema;

/**
 * The tube. A single WebGL2 pass applied to whatever `<HtmlInCanvas>` captured.
 * Use it through `<Crt>`; the parameters are documented in `params.ts`.
 */
export const crtEffect = createEffect<CrtEffectParams, CrtState>({
  type: "app.cronista.crt",
  label: "crt()",
  documentationLink: null,
  backend: "webgl2",
  calculateKey: (params) =>
    `crt-${KEY_ORDER.map((k) => round(params[k])).join(",")}`,
  setup,
  apply: ({ source, width, height, params, state, flipSourceY }) => {
    const { gl, program, vao, texture, uniforms: u } = state;

    gl.viewport(0, 0, width, height);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipSourceY);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      source as TexImageSource,
    );
    gl.generateMipmap(gl.TEXTURE_2D);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);

    gl.uniform1i(u.uSource, 0);
    gl.uniform2f(u.uRes, width, height);
    gl.uniform1f(u.uFrame, params.frame);
    gl.uniform1f(u.uSeed, params.seed);
    gl.uniform1f(u.uDistort, params.distortion);
    gl.uniform1f(u.uZoom, params.zoom);
    gl.uniform1f(u.uCorner, params.corner);
    gl.uniform1f(u.uVignette, params.vignette);
    gl.uniform1f(u.uScan, params.scanline);
    gl.uniform1f(u.uScanLines, params.scanlines);
    gl.uniform1f(u.uMask, params.mask);
    gl.uniform1f(u.uBleed, params.chromaBleed);
    gl.uniform1f(u.uBloom, params.bloom);
    gl.uniform1f(u.uAberr, params.aberration);
    gl.uniform1f(u.uNoise, params.noise);
    gl.uniform1f(u.uHum, params.hum);
    gl.uniform1f(u.uFlicker, params.flicker);
    gl.uniform1f(u.uRoll, params.roll);
    gl.uniform1f(u.uTear, params.tear);
    gl.uniform1f(u.uStatic, params.staticAmount);
    gl.uniform1f(u.uDrop, params.colorDrop);
    gl.uniform1f(u.uHead, params.headSwitch);
    gl.uniform1f(u.uJitter, params.jitter);
    gl.uniform2f(u.uPower, params.powerX, params.powerY);
    gl.uniform1f(u.uGlow, params.glow);
    gl.uniform1f(u.uBright, params.brightness);
    gl.uniform3f(u.uTint, params.tintR, params.tintG, params.tintB);

    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(null);
  },
  cleanup: ({ gl, program, vao, vbo, texture }) => {
    gl.deleteTexture(texture);
    gl.deleteBuffer(vbo);
    gl.deleteProgram(program);
    gl.deleteVertexArray(vao);
  },
  schema,
  validateParams: (params) => {
    for (const key of KEY_ORDER) {
      const value = params[key];
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new TypeError(`crt(): "${key}" must be a finite number`);
      }
    }
  },
});
