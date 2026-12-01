import React from "react";
import { Composition } from "remotion";
import { PearlShort, PEARL_FRAMES } from "./pearl/Pearl";

export const RemotionRoot: React.FC = () => (
  <Composition id="PearlShort" component={PearlShort} durationInFrames={PEARL_FRAMES} fps={30} width={1080} height={1920} />
);
