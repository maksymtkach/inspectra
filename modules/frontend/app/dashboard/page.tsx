import Link from "next/link";

export default function DashboardPage() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid grid-cols-2 gap-4">
        <Link href="/tests" className="p-4 border rounded hover:bg-gray-50">
          <h2 className="font-semibold">My Tests</h2>
          <p className="text-sm text-gray-500">View and manage your tests</p>
        </Link>
        <Link href="/detector" className="p-4 border rounded hover:bg-gray-50">
          <h2 className="font-semibold">AI Detector</h2>
          <p className="text-sm text-gray-500">Analyze text for AI-generated content</p>
        </Link>
      </div>
    </div>
  );
}
