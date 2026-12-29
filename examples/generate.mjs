import {box} from "./box.mjs";
import {writeFileSync} from "node:fs";
const bodies=[box("base",[0,0,-10],[100,80,0]),box("plate",[20,35,0],[80,45,40])];
writeFileSync(new URL("./t-joint.json",import.meta.url),JSON.stringify({bodies},null,2)+"\n");
