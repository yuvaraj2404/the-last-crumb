import React from "react";
import { Composition, registerRoot } from "remotion";
import { Eggs, SECONDS } from "./Eggs";

registerRoot(() => <Composition id="Eggs" component={Eggs} durationInFrames={SECONDS * 30} fps={30} width={1920} height={1080} defaultProps={{ sound: true }} />);
