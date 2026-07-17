import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import CrudPage from "@/components/CrudPage";

export default function CmsPage() {
  const [tab, setTab] = useState("homepage");
  const [pages, setPages] = useState({});
  const [current, setCurrent] = useState({ title: "", content: "" });

  useEffect(() => {
    ["homepage", "terms", "privacy", "contact"].forEach(async (slug) => {
      const { data } = await api.get(`/cms/pages/${slug}`);
      setPages((prev) => ({ ...prev, [slug]: data }));
    });
  }, []);

  useEffect(() => { setCurrent(pages[tab] || { title: "", content: "" }); }, [tab, pages]);

  const save = async () => {
    try {
      await api.put(`/cms/pages/${tab}`, { slug: tab, title: current.title, content: current.content, meta: {} });
      toast.success("Saved");
      setPages({ ...pages, [tab]: current });
    } catch (e) { toast.error("Failed"); }
  };

  return (
    <div>
      <PageHeader eyebrow="Content" title="CMS Management" subtitle="Edit public-facing content: Homepage, Terms, Privacy, Contact, Announcements, News, FAQs, Banners & Gallery."/>
      <div className="flex gap-2 mb-4 flex-wrap">
        {["homepage", "terms", "privacy", "contact", "announcements", "news", "faqs", "banners", "gallery"].map((t) => (
          <button
            key={t}
            data-testid={`cms-tab-${t}`}
            onClick={() => setTab(t)}
            className={`bv-btn-outline text-xs ${tab === t ? "bg-[var(--bv-primary)] text-white border-[var(--bv-primary)]" : ""}`}
          >
            {t.toUpperCase()}
          </button>
        ))}
      </div>

      {["homepage", "terms", "privacy", "contact"].includes(tab) && (
        <div className="bv-card p-5 space-y-3 max-w-3xl">
          <input data-testid="cms-title" className="bv-input" value={current.title || ""} onChange={(e) => setCurrent({...current, title: e.target.value})} placeholder="Title"/>
          <textarea data-testid="cms-content" className="bv-input h-64 py-3" value={current.content || ""} onChange={(e) => setCurrent({...current, content: e.target.value})} placeholder="Content (supports plain text or HTML)…"/>
          <div className="flex justify-end">
            <button data-testid="cms-save" className="bv-btn-primary" onClick={save}>Save</button>
          </div>
        </div>
      )}
      {tab === "announcements" && <CrudPage title="Announcements" eyebrow="Content" endpoint="/announcements" testIdPrefix="ann" fields={[
        { name: "title", label: "Title", required: true },
        { name: "body", label: "Body", type: "textarea", required: true },
        { name: "active", label: "Active", type: "checkbox" },
      ]} columns={[{key:"title", label:"Title"}, {key:"active", label:"Active"}]}/>}
      {tab === "news" && <CrudPage title="News" eyebrow="Content" endpoint="/news" testIdPrefix="news" fields={[
        { name: "title", label: "Title", required: true },
        { name: "body", label: "Body", type: "textarea", required: true },
        { name: "image_url", label: "Image URL" },
        { name: "published", label: "Published", type: "checkbox" },
      ]} columns={[{key:"title", label:"Title"}, {key:"published", label:"Published"}]}/>}
      {tab === "faqs" && <CrudPage title="FAQs" eyebrow="Content" endpoint="/faqs" testIdPrefix="faq" fields={[
        { name: "question", label: "Question", required: true },
        { name: "answer", label: "Answer", type: "textarea", required: true },
        { name: "order", label: "Order", type: "number" },
      ]} columns={[{key:"order",label:"#"}, {key:"question",label:"Question"}]}/>}
      {tab === "banners" && <CrudPage title="Banners" eyebrow="Content" endpoint="/banners" testIdPrefix="banner" fields={[
        { name: "image_url", label: "Image URL", required: true },
        { name: "link", label: "Link" },
        { name: "caption", label: "Caption" },
        { name: "active", label: "Active", type: "checkbox" },
      ]} columns={[{key:"caption",label:"Caption"}, {key:"active",label:"Active"}]}/>}
      {tab === "gallery" && <CrudPage title="Gallery" eyebrow="Content" endpoint="/gallery" testIdPrefix="gallery" fields={[
        { name: "image_url", label: "Image URL", required: true },
        { name: "caption", label: "Caption" },
      ]} columns={[{key:"image_url",label:"URL", render:(v)=><img src={v} alt="" className="w-16 h-10 object-cover rounded"/>}, {key:"caption",label:"Caption"}]}/>}
    </div>
  );
}
