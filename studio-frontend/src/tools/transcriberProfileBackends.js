const BACKEND_TYPES = ["voxstral", "openai_streaming"]
const BACKEND_NAME = /^[A-Za-z0-9._-]{1,64}$/

export function acceptsBackends(type) {
  return BACKEND_TYPES.includes(type)
}

export function parseCapacity(text) {
  const value = String(text).trim()
  if (value === "") return undefined
  return /^\d+$/.test(value) ? Number(value) : value
}

export function validateBackends(backends) {
  if (!Array.isArray(backends)) return []
  const counts = {}
  backends.forEach((backend) => {
    counts[backend?.name] = (counts[backend?.name] || 0) + 1
  })
  return backends.map((backend) => {
    const { name, endpoint, capacity } = backend || {}
    const errors = {}
    if (!name) errors.name = "required"
    else if (typeof name !== "string" || !BACKEND_NAME.test(name))
      errors.name = "invalid"
    else if (counts[name] > 1) errors.name = "duplicate"
    if (typeof endpoint !== "string" || !endpoint) errors.endpoint = "required"
    if (
      capacity !== undefined &&
      !(Number.isInteger(capacity) && capacity >= 1)
    )
      errors.capacity = "invalid"
    return errors
  })
}

export function hasBackendErrors(config) {
  if (!acceptsBackends(config?.type)) return false
  return validateBackends(config.backends).some(
    (errors) => Object.keys(errors).length > 0,
  )
}

export function nextBackendName(backends) {
  const names = new Set(backends.map((backend) => backend?.name))
  let index = backends.length + 1
  while (names.has(`backend-${index}`)) index++
  return `backend-${index}`
}

export function withBackends(config) {
  if (!acceptsBackends(config.type)) return config
  return { ...config, backends: config.backends ?? [] }
}
