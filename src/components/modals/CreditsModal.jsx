import Modal from '../Modal.jsx';

function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h3 className="display text-xl text-brass-light">{title}</h3>
      {children}
    </section>
  );
}

/** Credits and provenance, rendered from the content of CREDITS.md. No links. */
export default function CreditsModal({ onClose }) {
  return (
    <Modal title="Créditos y procedencia" onClose={onClose} wide>
      <div className="space-y-5 text-sm leading-relaxed text-ivory/90">
        <p>
          <strong>Kill Engine</strong> es un proyecto independiente, abierto, <strong>sin fines de lucro</strong> y
          con propósito exclusivamente <strong>educativo y recreativo</strong>.
        </p>
        <Section title="Inspiración y aviso legal">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Las mecánicas de gestión de marchas, cartas de velocidad, calor del motor, estrés, adrenalina y
              rebufo están inspiradas en el juego de mesa <em>Heat: Pedal to the Metal</em> (Asger Harding
              Granerud y Daniel Skjold Pedersen / Days of Wonder).
            </li>
            <li>
              Este proyecto <strong>no tiene afiliación, patrocinio ni respaldo comercial</strong> de los autores
              ni de las editoriales del juego original. No incluye logotipos comerciales ni material propietario.
            </li>
          </ul>
        </Section>
        <Section title="Aportaciones comunitarias de circuitos">
          <p>
            Gracias a las personas de la comunidad que crearon y compartieron material fan-made y variantes de
            circuitos clásicos, que sirvieron de referencia para los trazados de esta versión:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Mónaco / Monte Carlo</strong>, <strong>Suzuka</strong>, <strong>Knockhill</strong>,
              {' '}<strong>Montjuïc</strong> y <strong>Nürburgring Süd</strong>.</li>
            <li><strong>México</strong> y <strong>Las Vegas</strong>, en versiones para imprimir.</li>
          </ul>
          <p>
            <strong>Mapas de circuitos creados por la comunidad, usados con permiso de sus autores solo con fines
            no comerciales.</strong> Las imágenes de circuito usadas en la web se optimizaron a partir de esos
            archivos conservando sus créditos comunitarios.
          </p>
        </Section>
        <Section title="Tableros, colores extra y piezas">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Jugador blanco:</strong> tableros y cartas comunitarias para el color blanco.</li>
            <li><strong>Cinco colores adicionales:</strong> verde brillante, café, rosa, morado y turquesa, con un modelo 3D del coche.</li>
            <li><strong>Caja organizadora 3D:</strong> modelo comunitario conservado solo como referencia local.</li>
          </ul>
        </Section>
        <Section title="Arte original">
          <p>
            Las cartas, los fondos de tablero (desierto, campiña, bosque, costa, colinas, aeródromo y ciudad), la
            imagen de portada y el emblema son arte original creado para Kill Engine con apoyo de generación de
            imágenes, sin logotipos ni arte comercial. La procedencia de cada pieza está documentada en el
            proyecto.
          </p>
        </Section>
        <Section title="Arte original de cartas (atlas de respaldo)">
          <p>
            La ilustración de las cartas es una obra original creada para Kill Engine en un atlas de 3 × 2 (coche
            rojo en el desierto, azul en la campiña, amarillo en una curva, verde en una recta, cabina al
            atardecer para el estrés y motor caliente para el calor), sin logotipos ni arte comercial.
          </p>
          <p>Los trazados de pista del motor de juego y los textos y valores de la interfaz son originales de esta adaptación.</p>
        </Section>
      </div>
    </Modal>
  );
}
