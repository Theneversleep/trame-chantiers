const config = require("./stitch.tailwind.cjs");
module.exports = { ...config, content: ["./components/reports.tsx", "./components/operations.tsx", "./components/stitch-*.tsx"], important: ".stitch-ui", corePlugins: {preflight:false} };
