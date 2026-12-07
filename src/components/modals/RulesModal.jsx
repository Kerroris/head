import Modal from '../Modal.jsx';
import { RULES } from '../../content/rules.js';

/** Full rules in Spanish. The text is data (content/rules.js) and has no external links. */
export default function RulesModal({ onClose }) {
  return (
    <Modal title="Reglas" onClose={onClose} wide>
      <div className="space-y-5">
        {RULES.map((section) => (
          <section key={section.id} aria-labelledby={'rules-' + section.id}>
            <h3 id={'rules-' + section.id} className="display text-xl text-racing-deep">{section.title}</h3>
            <div className="mt-1 space-y-2 text-sm leading-relaxed">
              {section.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>
          </section>
        ))}
      </div>
    </Modal>
  );
}
