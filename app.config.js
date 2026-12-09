module.exports = ({ config }) => {
  const raw = process.env.EXPO_PUBLIC_BASE_PATH || '';
  const basePath = raw ? `/${raw.replace(/^\/+|\/+$/g, '')}` : '';
  return {
    ...config,
    experiments: {
      ...(config.experiments || {}),
      ...(basePath ? { baseUrl: basePath } : {}),
    },
  };
};
