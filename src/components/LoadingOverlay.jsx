const LoadingOverlay = ({ message = "Loading..." }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/80 backdrop-blur-sm"
    role="status"
    aria-live="polite"
  >
    <div className="mx-4 max-w-sm rounded-xl border border-white/10 bg-gray-800 p-8 text-white shadow-xl">
      <div className="flex flex-col items-center space-y-4">
        <div className="h-12 w-12 rounded-full border-4 border-gray-600 border-t-blue-400 motion-safe:animate-spin" />
        <div className="text-center">
          <h2 className="mb-1 text-lg font-medium text-white">Tales</h2>
          <p className="text-sm text-gray-300">{message}</p>
        </div>
      </div>
    </div>
  </div>
);

export default LoadingOverlay;
