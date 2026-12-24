import React from "react";
import { Composition } from "remotion";
import { size } from "./theme";
import { GlassWalls, SECONDS } from "./film/GlassWalls";

export const Root: React.FC = () => (
  <Composition id="GlassWalls" component={GlassWalls} durationInFrames={SECONDS * size.fps} fps={size.fps} width={size.width} height={size.height} defaultProps={{ sound: true }} />
);
