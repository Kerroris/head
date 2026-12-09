import { Fragment } from 'react';
import { parseBold } from './coachLayout.js';

/** Lesson copy with `**n**` rendered as <strong>; everything else stays plain text, never HTML. */
export default function BoldText({ text }) {
  return parseBold(text).map((segment, index) => (
    segment.bold
      ? <strong key={index} className="tabular font-bold text-brass-light">{segment.text}</strong>
      : <Fragment key={index}>{segment.text}</Fragment>
  ));
}
