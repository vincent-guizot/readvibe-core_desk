let get;

export function setWorkspaceGet(handler) {
  get = handler;
}

export default {
  get: (...args) => get(...args),
};
