// Habit icon from the Lucide catalog (iconCatalog, ui/legacy/04-format-language.js), same markup as renderIcon().

import React from "react";
import { iconCatalog } from "../runtime.js";

export function Icon({ name, className = "" }) {
  const key = iconCatalog[name] ? name : "target";
  return <svg className={`lucide-icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconCatalog[key] }}></svg>;
}
