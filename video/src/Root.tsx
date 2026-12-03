import { AbsoluteFill, Composition, Folder } from "remotion";
import { LookDev, calculateLookDevMetadata } from "./compositions/LookDev";
import { BroadcastDemo } from "./compositions/lookdev/BroadcastDemo";
import { TerminalDemo } from "./compositions/lookdev/TerminalDemo";
import {
  Promo,
  calculatePromoMetadata,
  promoSchema,
} from "./compositions/Promo";
import { Crt } from "./crt/Crt";
import type { CrtLook } from "./crt/params";
import { TRAMO_APP_SIZE, TramoWindow } from "./studio/TramoWindow";

/** One kit on its own, with or without the tube, for judging raw artwork. */
const kit =
  (look: CrtLook, Demo: React.FC): React.FC<{ readonly crt: boolean }> =>
  ({ crt }) =>
    crt ? (
      <Crt look={look}>
        <Demo />
      </Crt>
    ) : (
      <AbsoluteFill>
        <Demo />
      </AbsoluteFill>
    );

const KitBroadcast = kit("broadcast", BroadcastDemo);
const KitTerminal = kit("terminal", TerminalDemo);

/** Tramo's window alone at its native size, on one capture, to check it against the app. */
const AppReplica: React.FC<{ readonly shot: string }> = ({ shot }) => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    <TramoWindow shot={shot} />
  </AbsoluteFill>
);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Promo"
        component={Promo}
        durationInFrames={3900}
        fps={60}
        width={1920}
        height={1080}
        schema={promoSchema}
        defaultProps={{ lang: "en", silent: false }}
        calculateMetadata={calculatePromoMetadata}
      />
      <Composition
        id="LookDev"
        component={LookDev}
        durationInFrames={840}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{ plate: null }}
        calculateMetadata={calculateLookDevMetadata}
      />
      <Folder name="Kits">
        <Composition
          id="KitBroadcast"
          component={KitBroadcast}
          durationInFrames={300}
          fps={60}
          width={1920}
          height={1080}
          defaultProps={{ crt: true }}
        />
        <Composition
          id="KitTerminal"
          component={KitTerminal}
          durationInFrames={360}
          fps={60}
          width={1920}
          height={1080}
          defaultProps={{ crt: true }}
        />
        <Composition
          id="AppReplica"
          component={AppReplica}
          durationInFrames={60}
          fps={60}
          width={TRAMO_APP_SIZE.width}
          height={TRAMO_APP_SIZE.height}
          defaultProps={{ shot: "home-idle" }}
        />
      </Folder>
    </>
  );
};
