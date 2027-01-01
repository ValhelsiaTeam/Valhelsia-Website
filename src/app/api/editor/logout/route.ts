import { redirect } from 'next/navigation';
import { deleteSession } from '@/lib/editor/session';

export async function POST() {
  await deleteSession();
  redirect('/docs');
}
