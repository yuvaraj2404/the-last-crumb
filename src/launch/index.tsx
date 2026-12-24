import React from "react";
import { Composition, registerRoot } from "remotion";
import { SECONDS, Tuppence } from "./Tuppence";

registerRoot(() => <Composition id="Tuppence" component={Tuppence} durationInFrames={SECONDS * 60} fps={60} width={1920} height={1080} defaultProps={{ sound: true }} />);
