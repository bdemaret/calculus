import { getTranslations, setRequestLocale } from "next-intl/server";
import { NO_INDEX } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "offline" });
  return { ...NO_INDEX, title: t("title") };
}

/** Page affichée par le service worker (`public/sw.js`) quand une page ne peut pas être chargée faute de réseau. */
export default async function OfflinePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("offline");

  return (
    <article className="stack">
      <h1>{t("title")}</h1>
      <p>{t("text")}</p>
      <div>
        {/* Lien vers l'adresse courante (celle de la page demandée, pas /offline) : recharge même sans JavaScript. */}
        <a className="btn" href="">
          {t("retry")}
        </a>
      </div>
    </article>
  );
}
