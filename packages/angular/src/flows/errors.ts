export interface NormalizedFieldError {
  field: string;
  messages: string[];
  userFriendlyLabel: string;
}

export interface SubmitError {
  message: string;
  fieldErrors: NormalizedFieldError[];
}
