import {Config} from '@remotion/cli/config';

// Remotion is a build-time/CI renderer only (docs/design/remotion-plan.md §5).
// Renders are triggered manually (workflow_dispatch) or on release tags —
// never on every push, and never from the Vite app.
Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
