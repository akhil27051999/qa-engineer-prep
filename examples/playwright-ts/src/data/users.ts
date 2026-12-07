// saucedemo prints these public practice accounts on its own login page.
// Read from env first so the same tests can point at a private copy of the app.
export const PASSWORD = process.env.SAUCE_PASSWORD ?? 'secret_sauce';

export const users = {
  standard: 'standard_user',
  lockedOut: 'locked_out_user',
} as const;
