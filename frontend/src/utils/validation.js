// Shared validation helpers for registration forms

export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// Allows Unicode letters, combining marks (for Indian/accented scripts), spaces, &, apostrophes, hyphens, and periods; requires at least one letter; rejects digits.
export const COLLEGE_OR_DEPT_NAME_REGEX = /^(?=.*\p{L})[\p{L}\p{M}\s&'.-]+$/u;

// Allows Unicode letters, combining marks (for Indian/accented scripts), spaces, periods (initials), apostrophes, and hyphens; requires at least one letter; rejects digits.
export const PERSON_NAME_REGEX = /^(?=.*\p{L})[\p{L}\p{M}\s'.-]+$/u;

export const isValidEmail = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && EMAIL_REGEX.test(trimmed);
};

export const isValidCollegeOrDepartmentName = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && COLLEGE_OR_DEPT_NAME_REGEX.test(trimmed);
};

export const isValidPersonName = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && PERSON_NAME_REGEX.test(trimmed);
};
