import { webLink } from '../../lib/labels'

/** Plain text with its web addresses turned into links, shown by site name. */
export function LinkedText({ text }: { text: string }) {
  return text.split(/(https?:\/\/\S+)/i).map((part, i) => {
    // Odd parts are the matches. A trailing full stop or bracket belongs to the sentence.
    const [, url, rest] = (i % 2 && part.match(/^(.*?)([.,;:)\]]*)$/)) || []
    const href = webLink(url)
    if (!href) return part
    return (
      <span key={i}>
        <a href={href} target="_blank" rel="noreferrer" title={href} onClick={(e) => e.stopPropagation()} className="text-gold-300 underline-offset-2 hover:underline">
          {new URL(href).hostname.replace(/^www\./, '')}
        </a>
        {rest}
      </span>
    )
  })
}
