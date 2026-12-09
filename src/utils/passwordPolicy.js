export function getPasswordRequirements(password, { admin = false } = {}) {
  return [
    {
      id: 'length',
      label: admin ? '8–128 characters' : '5–128 characters',
      met: password.length >= (admin ? 8 : 5) && password.length <= 128,
    },
    ...(admin ? [{ id: 'uppercase', label: 'At least one uppercase letter', met: /[A-Z]/.test(password) }] : []),
    { id: 'number', label: 'At least one number', met: /[0-9]/.test(password) },
    { id: 'special', label: 'At least one special character', met: /[^A-Za-z0-9\s]/.test(password) },
  ]
}

export function isPasswordStrongEnough(password, options) {
  return getPasswordRequirements(password, options).every((requirement) => requirement.met)
}
