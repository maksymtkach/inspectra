import Link from "next/link";

export default function DashboardPage() {
  return (
    <div className="max-w-3xl mx-auto p-8">
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/tests"
          className="bg-white border rounded-lg p-6 hover:border-black transition-colors"
        >
          <h2 className="font-semibold text-lg mb-1">Tests</h2>
          <p className="text-sm text-gray-500">Create and manage your tests, view submissions</p>
        </Link>
        <Link
          href="/detector"
          className="bg-white border rounded-lg p-6 hover:border-black transition-colors"
        >
          <h2 className="font-semibold text-lg mb-1">AI Detector</h2>
          <p className="text-sm text-gray-500">Check any text for AI-generated content</p>
        </Link>
      </div>
    </div>
  );
}
