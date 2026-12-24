import './samples.css'

import { useState } from 'react'
import type { SampleBlock, SampleDocument } from '../../content/samples/types'
import { useI18n } from '../../i18n'
import { Dialog } from '../ui'

/** A finished sample document on an A4 page, with a larger view to read it. */
export function SamplePage({ sample }: { sample: SampleDocument }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)

  return (
    <div className="sample">
      <div className="sample__frame">
        <SampleSheet sample={sample} />
        <button type="button" className="sample__open" onClick={() => setOpen(true)}>
          <span className="sample__open-label">
            {t('samples.enlarge')}
            <span className="sr-only">: {sample.title}</span>
          </span>
        </button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('samples.dialogTitle')} closeLabel={t('common.close')} width="lg">
        {open ? (
          <div className="sample__large">
            <SampleSheet sample={sample} />
            <p className="sample__note">{t('samples.note')}</p>
          </div>
        ) : null}
      </Dialog>
    </div>
  )
}

/** The page itself. Sizes follow its width, so it looks the same at any size (samples.css). */
function SampleSheet({ sample }: { sample: SampleDocument }) {
  return (
    <div className="sample-sheet">
      <div className="sample-sheet__page">
        {sample.letterhead ? (
          <div className="sample-sheet__letterhead">
            {sample.letterhead.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        ) : null}
        {sample.meta ? (
          <div className="sample-sheet__meta">
            {sample.meta.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        ) : null}
        {sample.to ? (
          <div className="sample-sheet__to">
            {sample.to.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        ) : null}
        <p className="sample-sheet__title">{sample.title}</p>
        {sample.body.map((block, index) => (
          <Block key={index} block={block} />
        ))}
        {sample.signatures ? (
          <div className="sample-sheet__signatures">
            {sample.signatures.map(({ role, name }) => (
              <div key={role} className="sample-sheet__signature">
                <p>{name}</p>
                <p>{role}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function Block({ block }: { block: SampleBlock }) {
  if ('heading' in block) return <p className="sample-sheet__heading">{block.heading}</p>
  if ('text' in block) return <p>{block.text}</p>
  if ('list' in block) {
    return (
      <ul className="sample-sheet__list">
        {block.list.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    )
  }
  if ('facts' in block) {
    return (
      <dl className="sample-sheet__facts">
        {block.facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    )
  }
  const { head, rows, totals = 0, numeric } = block.table
  return (
    <table className={numeric ? 'sample-sheet__table sample-sheet__table--numeric' : 'sample-sheet__table'}>
      <thead>
        <tr>
          {head.map((cell) => (
            <th key={cell} scope="col">
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row[0]} className={index >= rows.length - totals ? 'sample-sheet__total' : undefined}>
            {row.map((cell, column) => (
              <td key={column}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
