import { labelAllows } from './lib/state.js'
self.onmessage = ({ data: { id, site, label } }) => {
  const overrides = label ? { [site]: label } : {}
  postMessage({ id, verdict: labelAllows(site, overrides) })
}
