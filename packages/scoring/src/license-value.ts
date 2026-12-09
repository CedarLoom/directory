// npm's UNLICENSED, SPDX's NONE or the bare word proprietary grants no license; a sentence that starts with it is a license of its own.
export const withholdsLicense = /^\s*(?:unlicensed|none|proprietary\.?)\s*$/i;
// A blank value and SPDX's NOASSERTION, which implies no meaning (SPDX 2.3), state nothing: the next source applies.
const statesNothing = /^\s*(?:noassertion\s*)?$/i;

/** A license value that states something: neither missing, blank nor NOASSERTION. */
export const givenLicense = (value: string | undefined): value is string =>
  value !== undefined && !statesNothing.test(value);

/** Whether a license field has a value that is neither blank, NOASSERTION nor a withholding word; its text is not read. */
export function isLicenseValue(value: string): boolean {
  return givenLicense(value) && !withholdsLicense.test(value);
}
