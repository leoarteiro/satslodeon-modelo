// Small helper to build elements: el("a", { href }, "text", child, ...). null/undefined children are skipped.
export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null));
  return node;
};
