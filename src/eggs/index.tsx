import React from "react";
import { Composition, registerRoot } from "remotion";
import { Eggs, SECONDS } from "./Eggs";

const film = { component: Eggs, durationInFrames: SECONDS * 30, fps: 30, defaultProps: { sound: true } };
registerRoot(() => (
  <>
    <Composition id="Eggs" {...film} width={1920} height={1080} />
    <Composition id="EggsTall" {...film} width={1080} height={1920} />
  </>
));
