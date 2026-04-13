import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-bold mb-4">AI Detection Platform</h1>
      <p className="text-gray-600 mb-8">Create tests, collect responses, detect AI-generated content</p>
      <div className="flex gap-4">
        <Link href="/dashboard" className="px-4 py-2 bg-black text-white rounded">
          Dashboard
        </Link>
        <Link href="/auth/login" className="px-4 py-2 border rounded">
          Login
        </Link>
      </div>
    </main>
  );
}
