/**
 * The "machine used" signal: how a lab reports that the learner worked
 * it, as opposed to the lab merely mounting and emitting its idle state.
 *
 * The level pages provide the callback; LabShell raises it on the first
 * real control event inside the machine. It travels by context so every
 * lab gets it from the shell without forwarding a prop. Hosts that award
 * nothing for lab use (Level 0, placement) simply provide no callback.
 */

import { createContext } from "react";

export const MachineUseContext = createContext<(() => void) | null>(null);
