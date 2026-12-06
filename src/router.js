const routes = {};
let currentCleanup = null;

export function registerRoute(pattern, handler) {
  routes[pattern] = handler;
}

export function navigate(path) {
  window.location.hash = path;
}

export function getRouteParams() {
  const hash = window.location.hash.slice(1) || '/';
  const match = matchRoute(hash);
  return {
    path: hash,
    params: match ? match.params : {}
  };
}

function matchRoute(hash) {
  if (routes[hash]) {
    return { handler: routes[hash], params: {} };
  }

  for (const pattern in routes) {
    const patternParts = pattern.split('/').filter(Boolean);
    const hashParts = hash.split('/').filter(Boolean);
    
    if (patternParts.length === hashParts.length && pattern.includes(':')) {
      let isMatch = true;
      const params = {};
      
      for (let i = 0; i < patternParts.length; i++) {
        if (patternParts[i].startsWith(':')) {
          const paramName = patternParts[i].slice(1);
          params[paramName] = hashParts[i];
        } else if (patternParts[i] !== hashParts[i]) {
          isMatch = false;
          break;
        }
      }
      
      if (isMatch) {
        return { handler: routes[pattern], params };
      }
    }
  }
  
  return { handler: routes['/'] || null, params: {} };
}

export function handleRoute() {
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }
  
  const hash = window.location.hash.slice(1) || '/';
  let match = matchRoute(hash);
  
  if (!match.handler && hash !== '/') {
    // 404 fallback
    navigate('/');
    return;
  }
  
  if (match && match.handler) {
    const app = document.getElementById('app');
    const { render, init, cleanup } = match.handler;
    
    if (app && render) {
      const content = render(match.params);
      if (typeof content === 'string') {
        app.innerHTML = content;
      } else if (content instanceof HTMLElement) {
        app.innerHTML = '';
        app.appendChild(content);
      }
    }
    
    if (init) {
      setTimeout(() => {
        init(match.params);
      }, 0);
    }
    
    if (cleanup) {
      currentCleanup = cleanup;
    }
    
    window.scrollTo(0, 0);
  }
}

export function initRouter() {
  window.addEventListener('hashchange', handleRoute);
  handleRoute();
}
