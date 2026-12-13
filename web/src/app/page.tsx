import { redirect } from "next/navigation";

/** MVP時点で公開しているのは管理画面のみ。応募者側はトークンURLから入る。 */
export default function Home() {
  redirect("/admin");
}
