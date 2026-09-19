const AppHeader = () => (
  <header className="my-8 p-5 text-center" data-testid="app-header">
    <h1 className="bg-gradient-to-r from-purple-600 via-pink-500 to-indigo-600 bg-clip-text text-5xl font-bold text-transparent">
      Tales
    </h1>
    <p className="mt-3 text-lg font-medium text-gray-600 dark:text-gray-300">For Journeys Worth Remembering</p>
    <div className="mt-4 flex items-center justify-center space-x-2" aria-hidden="true">
      {["bg-purple-400", "bg-pink-400", "bg-indigo-400"].map((color, i) => (
        <div
          key={color}
          className={`h-2 w-2 rounded-full motion-safe:animate-pulse ${color}`}
          style={{ animationDelay: `${i * 0.2}s` }}
        />
      ))}
    </div>
  </header>
);

export default AppHeader;
