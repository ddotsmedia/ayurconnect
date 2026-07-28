'use client'

// TipTap-backed rich editor for the news system. Emits HTML via onChange.
// Toolbar: bold, italic, H1/H2, bullet + ordered lists, blockquote, link,
// text-align (left/center/right). Deliberately conservative — the article
// system will grow this over time.

import { useCallback } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import TextAlign from '@tiptap/extension-text-align'
import {
  Bold, Italic, Heading1, Heading2, List, ListOrdered, Quote,
  Link as LinkIcon, AlignLeft, AlignCenter, AlignRight, Undo2, Redo2,
} from 'lucide-react'

type Props = {
  value: string
  onChange: (html: string) => void
  placeholder?: string
}

export function NewsEditor({ value, onChange, placeholder }: Props) {
  const editor = useEditor({
    // Hydration guard — TipTap warns in Next 15 without this.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Link.configure({ openOnClick: false, HTMLAttributes: { class: 'text-kerala-700 underline' } }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: 'prose prose-sm max-w-none min-h-[240px] px-3 py-2.5 focus:outline-none',
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  })

  const promptLink = useCallback(() => {
    if (!editor) return
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('URL (leave blank to remove link)', prev ?? 'https://')
    if (url === null) return
    if (url === '') { editor.chain().focus().extendMarkRange('link').unsetLink().run(); return }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }, [editor])

  if (!editor) return null

  return (
    <div className="border border-gray-200 rounded-md overflow-hidden bg-white">
      <div className="flex flex-wrap items-center gap-1 border-b border-gray-100 bg-gray-50 px-2 py-1.5">
        <Btn active={editor.isActive('bold')}          onClick={() => editor.chain().focus().toggleBold().run()}          aria="Bold"><Bold className="w-4 h-4" /></Btn>
        <Btn active={editor.isActive('italic')}        onClick={() => editor.chain().focus().toggleItalic().run()}        aria="Italic"><Italic className="w-4 h-4" /></Btn>
        <Divider />
        <Btn active={editor.isActive('heading', { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} aria="Heading 1"><Heading1 className="w-4 h-4" /></Btn>
        <Btn active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} aria="Heading 2"><Heading2 className="w-4 h-4" /></Btn>
        <Divider />
        <Btn active={editor.isActive('bulletList')}    onClick={() => editor.chain().focus().toggleBulletList().run()}    aria="Bullet list"><List className="w-4 h-4" /></Btn>
        <Btn active={editor.isActive('orderedList')}   onClick={() => editor.chain().focus().toggleOrderedList().run()}   aria="Ordered list"><ListOrdered className="w-4 h-4" /></Btn>
        <Btn active={editor.isActive('blockquote')}    onClick={() => editor.chain().focus().toggleBlockquote().run()}    aria="Blockquote"><Quote className="w-4 h-4" /></Btn>
        <Divider />
        <Btn active={editor.isActive({ textAlign: 'left' })}   onClick={() => editor.chain().focus().setTextAlign('left').run()}   aria="Align left"><AlignLeft className="w-4 h-4" /></Btn>
        <Btn active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()} aria="Align center"><AlignCenter className="w-4 h-4" /></Btn>
        <Btn active={editor.isActive({ textAlign: 'right' })}  onClick={() => editor.chain().focus().setTextAlign('right').run()}  aria="Align right"><AlignRight className="w-4 h-4" /></Btn>
        <Divider />
        <Btn active={editor.isActive('link')} onClick={promptLink} aria="Link"><LinkIcon className="w-4 h-4" /></Btn>
        <div className="ml-auto flex items-center gap-1">
          <Btn onClick={() => editor.chain().focus().undo().run()} aria="Undo" disabled={!editor.can().undo()}><Undo2 className="w-4 h-4" /></Btn>
          <Btn onClick={() => editor.chain().focus().redo().run()} aria="Redo" disabled={!editor.can().redo()}><Redo2 className="w-4 h-4" /></Btn>
        </div>
      </div>
      {editor.isEmpty && placeholder && (
        <div className="pointer-events-none absolute px-3 py-2.5 text-sm text-gray-400 select-none">{placeholder}</div>
      )}
      <EditorContent editor={editor} />
    </div>
  )
}

function Btn({
  onClick, active, disabled, aria, children,
}: {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  aria: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={aria}
      title={aria}
      className={`p-1.5 rounded text-gray-700 ${active ? 'bg-kerala-100 text-kerala-800' : 'hover:bg-gray-100'} disabled:opacity-40 disabled:cursor-not-allowed`}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <div className="w-px h-5 bg-gray-200 mx-1" />
}
