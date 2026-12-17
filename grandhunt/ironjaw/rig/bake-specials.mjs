import { bakeSkeletalMotions } from "../../bake-skeletal-motions.mjs";
import { fieldPoseAuthor } from "../../apex-motion.js";
import { biteHeadChain } from "../down-bite.js";
import { legChains } from "../roar.js";
import { darkAttackClips } from "../special-motions.js";

bakeSkeletalMotions(new URL("../ironjaw-motion.glb", import.meta.url), new URL("../ironjaw-special.glb", import.meta.url),
  (model, clips) => darkAttackClips(fieldPoseAuthor(model, clips, legChains, biteHeadChain)));
