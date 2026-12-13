import "@fontsource/caprasimo/latin-400.css";
import "@fontsource-variable/literata/opsz.css";
import "@fontsource/courier-prime/latin-400.css";
import "@fontsource/courier-prime/latin-700.css";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { restoreLights } from "./lib/lights";
import { rememberPlaces } from "./lib/travel";
import { guardHistory } from "./lib/unsaved";
import "./index.css";

guardHistory();
rememberPlaces();
restoreLights();
createRoot(document.getElementById("root")!).render(<App />);
