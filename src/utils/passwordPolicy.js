export function getPasswordRequirements(password) {
  return [
    { id: 'length', label: '8–128 characters', met: password.length >= 8 && password.length <= 128 },
    { id: 'uppercase', label: 'At least one uppercase letter', met: /[A-Z]/.test(password) },
    { id: 'number', label: 'At least one number', met: /[0-9]/.test(password) },
    { id: 'special', label: 'At least one special character', met: /[^A-Za-z0-9\s]/.test(password) },
  ]
}

export function isPasswordStrongEnough(password) {
  return getPasswordRequirements(password).every((requirement) => requirement.met)
}
