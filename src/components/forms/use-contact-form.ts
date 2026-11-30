"use client";

import { useReducer } from "react";
import type { FieldErrors } from "@/domain/contact/contact.schema";

export type Failure = { message: string };

export type FormState = {
  status: "idle" | "submitting" | "success" | "failed";
  errors: FieldErrors;
  /** Bumped on each failed submit so the summary effect re-runs and takes focus. */
  summaryTick: number;
  failure: Failure | null;
  failureTick: number;
  /** Bumped to remount the bot check after a response that consumed its token. */
  botResetKey: number;
  /** Bumped by "Send another message" so the fields remount empty. */
  formKey: number;
};

export type FormAction =
  | { type: "field"; name: keyof FieldErrors; message: string | undefined }
  | { type: "invalid"; errors: FieldErrors }
  | { type: "submitting" }
  | { type: "success" }
  | { type: "failed"; failure: Failure; resetBot: boolean }
  | { type: "reset" };

export const initialState: FormState = {
  status: "idle",
  errors: {},
  summaryTick: 0,
  failure: null,
  failureTick: 0,
  botResetKey: 0,
  formKey: 0,
};

/** Only valid transitions; a duplicate submit while submitting is ignored. */
export function reducer(state: FormState, action: FormAction): FormState {
  switch (action.type) {
    case "field": {
      const errors = { ...state.errors };
      if (action.message) errors[action.name] = action.message;
      else delete errors[action.name];
      return { ...state, errors };
    }
    case "invalid":
      return { ...state, status: "idle", errors: action.errors, failure: null, summaryTick: state.summaryTick + 1 };
    case "submitting":
      return state.status === "submitting" ? state : { ...state, status: "submitting", errors: {}, failure: null };
    case "success":
      return { ...state, status: "success" };
    case "failed":
      return {
        ...state,
        status: "failed",
        failure: action.failure,
        failureTick: state.failureTick + 1,
        botResetKey: action.resetBot ? state.botResetKey + 1 : state.botResetKey,
      };
    case "reset":
      return { ...initialState, botResetKey: state.botResetKey + 1, formKey: state.formKey + 1 };
  }
}

export function useContactForm() {
  return useReducer(reducer, initialState);
}
