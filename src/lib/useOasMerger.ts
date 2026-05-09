import { useState, useCallback } from "react";
import { OAS } from "@/src/types/oas";
import { mergeOas } from "./oas-engine";
import yaml from "js-yaml";

export function useOasMerger(initialPrd: OAS, initialTech: OAS) {
  const [prd, setPrd] = useState<OAS>(initialPrd);
  const [tech, setTech] = useState<OAS>(initialTech);
  const [target, setTarget] = useState<OAS>(prd);
  const [isMerged, setIsMerged] = useState(false);

  const handleMerge = () => {
    const result = mergeOas(prd, tech);
    setTarget(result);
    setIsMerged(true);
  };

  const parseAndSetPrd = (content: string) => {
    try {
      const parsed = (content.startsWith("{") ? JSON.parse(content) : yaml.load(content)) as OAS;
      setPrd(parsed);
      setTarget(parsed);
    } catch (e) {
      alert("Invalid OAS format. Please provide valid JSON or YAML.");
    }
  };

  const parseAndSetTech = (content: string) => {
    try {
      const parsed = (content.startsWith("{") ? JSON.parse(content) : yaml.load(content)) as OAS;
      setTech(parsed);
    } catch (e) {
      alert("Invalid OAS format. Please provide valid JSON or YAML.");
    }
  };

  const reset = () => {
    setPrd(initialPrd);
    setTech(initialTech);
    setTarget(initialPrd);
    setIsMerged(false);
  };

  const updateTargetNode = (path: string[], newData: any) => {
    setTarget(prev => {
      const newTarget = JSON.parse(JSON.stringify(prev));
      let curr = newTarget;
      for (let i = 0; i < path.length - 1; i++) {
        if (!curr[path[i]]) curr[path[i]] = {};
        curr = curr[path[i]];
      }
      curr[path[path.length - 1]] = newData;
      return newTarget;
    });
  };

  const revertNode = (path: string[], originalPrd: OAS) => {
    setTarget(prev => {
      const newTarget = JSON.parse(JSON.stringify(prev));
      let currPrd: any = originalPrd;
      let currTarget: any = newTarget;

      try {
        for (let i = 0; i < path.length - 1; i++) {
          currPrd = currPrd[path[i]];
          currTarget = currTarget[path[i]];
        }
        
        const key = path[path.length - 1];
        if (currPrd && currPrd[key] !== undefined) {
          currTarget[key] = JSON.parse(JSON.stringify(currPrd[key]));
        } else {
          // If it didn't exist in PRD, remove it (it was an addition)
          delete currTarget[key];
        }
      } catch (e) {
        console.error("Revert failed", e);
      }
      
      return newTarget;
    });
  };

  const clearPrd = () => {
    const empty: OAS = { openapi: "3.0.0", info: { title: "Empty", version: "0.0.0" }, paths: {} };
    setPrd(empty);
    setTarget(empty);
    setIsMerged(false);
  };

  const clearTech = () => {
    const empty: OAS = { openapi: "3.0.0", info: { title: "Empty", version: "0.0.0" }, paths: {} };
    setTech(empty);
    setIsMerged(false);
  };

  return {
    prd,
    tech,
    target,
    isMerged,
    handleMerge,
    updateTargetNode,
    revertNode,
    reset,
    parseAndSetPrd,
    parseAndSetTech,
    clearPrd,
    clearTech
  };
}
