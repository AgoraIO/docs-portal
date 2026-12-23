import { jsxs as multiple, jsx as single } from 'react/jsx-runtime';
import { publicPath } from './path.mjs';

export { Fragment } from 'react/jsx-runtime';

function mounted(render) {
  return (type, props, key) => {
    if (typeof type === 'string' && props) {
      for (const attr of ['href', 'src', 'poster', 'action']) {
        const value = publicPath(props[attr]);
        if (value !== props[attr]) {
          props = { ...props, [attr]: value };
        }
      }
    }
    return render(type, props, key);
  };
}

export const jsx = mounted(single);
export const jsxs = mounted(multiple);
