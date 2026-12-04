import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import "./styles/globals.css";
import "./app.css";
import "./readability.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <DirectionProvider locale="en-NG">
      <App />
    </DirectionProvider>
  </React.StrictMode>,
);
