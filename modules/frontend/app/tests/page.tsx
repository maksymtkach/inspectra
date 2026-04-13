import Link from "next/link";

export default function TestsPage() {
  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Tests</h1>
        <Link href="/tests/create" className="px-4 py-2 bg-black text-white rounded">
          Create Test
        </Link>
      </div>
      <p className="text-gray-500">No tests yet. Create your first test.</p>
    </div>
  );
}
