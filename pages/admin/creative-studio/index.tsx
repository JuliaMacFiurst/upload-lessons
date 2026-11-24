import type { GetServerSideProps } from 'next';
import { createPagesServerClient } from '@supabase/auth-helpers-nextjs';
import { assertAdminUser } from '../../../lib/server/admin-session';
import StudioEditor from '../../../components/creative-studio/StudioEditor';

export default StudioEditor;

export const getServerSideProps: GetServerSideProps = async context => {
  try {
    const client = createPagesServerClient(context);
    const { data: { user }, error } = await client.auth.getUser();
    assertAdminUser(user, error);
    return { props: { ownerId: user!.id } };
  } catch {
    return { redirect: { destination: '/admin', permanent: false } };
  }
};
