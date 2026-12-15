"use client";

import { useEffect } from "react";
import "./home2.css";
import { HOME_HTML } from "./homeMarkup";
import { initHome } from "./homeAnim";

// The landing page is ported from the design canvas (HomeSplit6). The markup is
// static (server-rendered for SEO via dangerouslySetInnerHTML); the hero canvas
// animation and the "make yourself at home" profile are driven by initHome().
export default function Home() {
  useEffect(() => {
    const cleanup = initHome();
    return cleanup;
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: HOME_HTML }} />;
}
