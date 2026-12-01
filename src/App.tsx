import { Suspense, lazy } from "solid-js";
import "./styles/app.css";

const Editor = lazy(() => import("./editor/Editor"));
const Overlay = lazy(() => import("./overlay/Overlay"));

const isOverlay = window.location.hash.startsWith("#/overlay");
if (isOverlay) document.documentElement.classList.add("is-overlay");

export default function App() {
  return <Suspense>{isOverlay ? <Overlay /> : <Editor />}</Suspense>;
}
