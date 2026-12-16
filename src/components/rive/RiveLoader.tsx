"use client";

import * as React from "react";
import { RuntimeLoader, useRive, useStateMachineInput } from "@rive-app/react-canvas";
import type { RiveStateInputs } from "./RiveProvider";

let loaderWasmConfigured = false;
function ensureRiveWasm() {
  if (!loaderWasmConfigured && typeof window !== "undefined") {
    RuntimeLoader.setWasmUrl("/rive/rive.wasm");
    loaderWasmConfigured = true;
  }
}

interface RiveCanvasRuntimeProps {
  src: string;
  stateMachine: string;
  inputs: RiveStateInputs;
  themeModeIndex: number;
  reducedMotion: boolean;
  isVisible: boolean;
  className?: string;
}

export function RiveCanvasRuntime({
  src,
  stateMachine,
  inputs,
  themeModeIndex,
  reducedMotion,
  isVisible,
  className,
}: RiveCanvasRuntimeProps) {
  ensureRiveWasm();

  const { rive, RiveComponent } = useRive({
    src,
    stateMachines: stateMachine,
    autoplay: !reducedMotion && isVisible,
  });

  const progressInput = useStateMachineInput(rive, stateMachine, "progress");
  const isCompletedInput = useStateMachineInput(rive, stateMachine, "isCompleted");
  const isActiveInput = useStateMachineInput(rive, stateMachine, "isActive");
  const isLoadingInput = useStateMachineInput(rive, stateMachine, "isLoading");
  const isCelebratingInput = useStateMachineInput(rive, stateMachine, "isCelebrating");
  const themeModeInput = useStateMachineInput(rive, stateMachine, "themeMode");
  const difficultyInput = useStateMachineInput(rive, stateMachine, "difficulty");
  const moodInput = useStateMachineInput(rive, stateMachine, "companionMood");

  React.useEffect(() => {
    if (!rive) return;
    if (!isVisible || reducedMotion) {
      rive.pause();
    } else {
      rive.play();
    }
  }, [rive, isVisible, reducedMotion]);

  React.useEffect(() => {
    return () => {
      try {
        rive?.cleanup?.();
      } catch {
        // ignore unmount cleanup errors
      }
    };
  }, [rive]);

  React.useEffect(() => {
    if (progressInput && inputs.progress !== undefined) progressInput.value = inputs.progress;
    if (isCompletedInput && inputs.isCompleted !== undefined) {
      isCompletedInput.value = inputs.isCompleted;
    }
    if (isActiveInput && inputs.isActive !== undefined) isActiveInput.value = inputs.isActive;
    if (isLoadingInput && inputs.isLoading !== undefined) isLoadingInput.value = inputs.isLoading;
    if (themeModeInput) themeModeInput.value = themeModeIndex;
    if (difficultyInput && inputs.difficulty !== undefined) {
      difficultyInput.value = inputs.difficulty;
    }
    if (moodInput && inputs.companionMood !== undefined) moodInput.value = inputs.companionMood;
    if (isCelebratingInput && inputs.isCelebrating) {
      isCelebratingInput.fire();
    }
  }, [
    progressInput,
    isCompletedInput,
    isActiveInput,
    isLoadingInput,
    isCelebratingInput,
    themeModeInput,
    difficultyInput,
    moodInput,
    inputs.progress,
    inputs.isCompleted,
    inputs.isActive,
    inputs.isLoading,
    inputs.isCelebrating,
    inputs.difficulty,
    inputs.companionMood,
    themeModeIndex,
  ]);

  return <RiveComponent className={className} />;
}
