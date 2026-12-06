import { p, table, ul } from '../info/types'
import type { AnswerContent, AnswerSlug } from './catalog'

/** The answer pages in English. English is the reference the other two are written from. */
export const ANSWERS_EN: Record<AnswerSlug, AnswerContent> = {
  'employment-contract': {
    title: 'What an Ethiopian employment contract must contain',
    pageTitle: 'Ethiopian employment contract requirements — {app}',
    description:
      'What Labour Proclamation No. 1156/2019 requires an employment contract in Ethiopia to say: the terms, the 60-working-day probation limit, notice periods, leave, and why there is no private-sector minimum wage.',
    answer:
      'An employment contract in Ethiopia is governed by Labour Proclamation No. 1156/2019, which repealed No. 377/2003. It should name the employer and the worker, the type of work and where it is done, the wage with how and when it is paid, and the duration. A contract with no fixed term — or with a fixed term that does not match a case the proclamation allows one for — is a contract for an indefinite period. Probation is not automatic: it exists only where the parties agreed it in writing, and it may not run beyond 60 working days from the first day of employment.',
    sections: [
      {
        id: 'contains',
        title: 'What the contract should say',
        blocks: [
          ul(
            'The employer’s name and address.',
            'The worker’s name, age and address.',
            'The type of work, and the place where it is done.',
            'The wage, how it is calculated, and the manner and interval of payment.',
            'The duration of the contract, and the date it starts.',
          ),
          p(
            'Leaving the duration out does not make the job temporary. It makes the contract one for an indefinite period, with the notice and severance that go with it.',
          ),
        ],
      },
      {
        id: 'probation',
        title: 'Probation',
        blocks: [
          p(
            'Where the parties agree a probation period, the agreement has to be in writing, and the period may not exceed 60 working days counted from the first day of employment. With nothing in writing there is no probation at all. A worker on probation may end the contract without notice.',
          ),
        ],
      },
      {
        id: 'notice',
        title: 'Notice',
        blocks: [
          table(
            ['Length of service', 'Notice from the employer'],
            ['Probation completed, up to 1 year', '1 month'],
            ['More than 1 year, up to 9 years', '2 months'],
            ['More than 9 years', '3 months'],
          ),
          p(
            'A worker who has completed probation resigns on 30 days’ notice. The one- and two-month tiers are in the proclamation’s own text; the longest tier comes from secondary guides, so confirm it against the gazette before relying on it.',
          ),
        ],
      },
      {
        id: 'leave',
        title: 'Leave a contract cannot take away',
        blocks: [
          ul(
            'Annual leave: 16 working days for the first year of service, and one further working day for every two additional years.',
            'Maternity leave: 30 consecutive days before the birth and 90 consecutive days after it, with pay — 120 days in all.',
            'Weekly rest: at least 24 consecutive hours.',
          ),
          p('Normal working hours are 8 in a day and 48 in a week.'),
        ],
      },
      {
        id: 'wage',
        title: 'Wages, and the minimum wage that does not exist',
        blocks: [
          p(
            'There is no national minimum wage for the private sector in Ethiopia. Proclamation No. 1156/2019 provides for a tripartite wage board — government, employers and trade unions — to set and revise one, but that board depends on a Council of Ministers regulation which has not been issued. Public-sector scales are set separately and do not bind private employers.',
          ),
        ],
      },
    ],
    watch: [
      p(
        'Citing Labour Proclamation No. 377/2003. It was repealed by No. 1156/2019, so a contract that cites it cites a law that no longer applies. [[app]] checks documents for exactly this.',
      ),
      p('Quoting a figure as Ethiopia’s minimum wage. There is none for the private sector, and the board that would set one has not been constituted.'),
      p('A probation period of three or six months. The limit is 60 working days, and probation exists only where the contract puts it in writing.'),
      p('Maternity leave of 90 days. It is 30 days before the birth and 90 after it, which is 120 days in all.'),
    ],
    faqs: [
      {
        q: 'How long can a probation period be in Ethiopia?',
        a: '60 working days, counted from the first day of employment, and only where the parties put the probation period in writing. There is no probation by default, and it cannot be extended past 60 working days.',
      },
      {
        q: 'How much notice must an employer give in Ethiopia?',
        a: 'One month for a worker who has completed probation and has up to a year of service, and two months for service of more than a year up to nine years. A worker resigning after probation gives 30 days’ notice.',
      },
      {
        q: 'Is there a minimum wage in Ethiopia?',
        a: 'Not for the private sector. Proclamation No. 1156/2019 provides for a wage board to set one, but the regulation that board needs has not been issued, so no private-sector minimum wage is in force. Public-sector scales are set separately.',
      },
    ],
    sources:
      'Labour Proclamation No. 1156/2019 (1156/2011 E.C.), which repealed Labour Proclamation No. 377/2003. Annual leave and maternity leave are from its Articles 77 and 88, the latter as amended by Corrigendum No. 15/2020. The wage board is Article 55(2).',
  },

  'power-of-attorney': {
    title: 'What makes a power of attorney work in Ethiopia',
    pageTitle: 'Power of attorney in Ethiopia: what makes it valid — {app}',
    description:
      'A power of attorney for Ethiopia has to be authenticated and registered before a bank, land office or court will act on it, and selling property needs special authority that names the act.',
    answer:
      'A power of attorney works in Ethiopia once it has been authenticated and registered — at the Documents Authentication and Registration Service, or, from abroad, through an Ethiopian embassy or consulate after the country it was signed in has legalised it. A printed and signed page that has not been authenticated is refused by banks, land offices and courts. Authority to sell, mortgage, give away or litigate has to be stated specially: a general power of attorney covers managing the principal’s affairs, not disposing of what they own. The power ends on the date it names, when the principal revokes it, and on the principal’s death.',
    sections: [
      {
        id: 'authenticate',
        title: 'Authentication is not a formality',
        blocks: [
          p(
            'Powers of attorney, and their cancellation, are among the documents Proclamation No. 922/2015 requires to be authenticated and registered. The principal attends in person with identification, and the agent is identified in the document.',
          ),
          p(
            'From outside Ethiopia the document is legalised in the country where it was signed and then authenticated by an Ethiopian embassy or consulate. Since April 2026 missions have moved these services onto the Ministry of Foreign Affairs’ digital system instead of walk-in appointments, so check the current steps with the mission rather than travelling to it.',
          ),
        ],
      },
      {
        id: 'special',
        title: 'General and special are not the same document',
        blocks: [
          p(
            'A general power of attorney lets an agent manage: collect rent, pay bills, deal with routine administration. Selling land or a house, mortgaging it, giving it away, withdrawing from an account or acting in a court case needs authority that names the act — and usually the property, the account or the case as well.',
          ),
          p(
            'An office asked to register a sale on a general power will refuse it. Naming the act, the thing it concerns and the period is what makes the document usable at the counter.',
          ),
        ],
      },
      {
        id: 'ends',
        title: 'When it ends',
        blocks: [
          ul(
            'On the date it gives, where it gives one. A power with no end date invites questions, so state one.',
            'When the principal revokes it. The revocation is authenticated and registered the same way, so that offices relying on the original can see it.',
            'On the principal’s death. A power of attorney is not a will: from the moment of death the agent has no authority, and the property passes through succession instead.',
          ),
        ],
      },
    ],
    watch: [
      p('Treating a signed printout as a power of attorney. Without authentication and registration it has no standing with a bank, a land office or a court.'),
      p('Assuming a general power of attorney can sell property. Disposing of property needs special authority naming the act.'),
      p('Using a power of attorney after the principal has died. It is void from the moment of death, whatever it says.'),
      p('Writing the authority vaguely. “To handle all my affairs in Ethiopia” is what gets a document rejected; the act, the property and the period are what get it accepted.'),
    ],
    faqs: [
      {
        q: 'Does a power of attorney for Ethiopia need to be authenticated?',
        a: 'Yes. Proclamation No. 922/2015 lists powers of attorney and their cancellation among the documents that must be authenticated and registered, and banks, land offices and courts check the register. An unauthenticated document is refused.',
      },
      {
        q: 'Can someone sell my house in Ethiopia with a general power of attorney?',
        a: 'No. A general power of attorney covers managing your affairs. Selling, mortgaging or giving away property needs special authority that names the act, and normally identifies the property itself.',
      },
      {
        q: 'Is a power of attorney still valid after the principal dies?',
        a: 'No. It ends at death. The deceased’s property passes by succession, which needs a certificate of heir from the court — not the power of attorney.',
      },
    ],
    sources:
      'Agency is governed by the Civil Code (Proclamation No. 165/1960). Authentication and registration of powers of attorney and their cancellation: Proclamation No. 922/2015. The embassy route changed in April 2026; confirm the current steps with the mission.',
  },

  inheritance: {
    title: 'What has to happen before an heir can claim anything in Ethiopia',
    pageTitle: 'Inheritance in Ethiopia: the certificate of heir — {app}',
    description:
      'Banks and land offices in Ethiopia act on a certificate of heir from the court, not on a death certificate. What the certificate is, how a surviving spouse’s common property differs from inheritance, and which forms of will hold.',
    answer:
      'In Ethiopia a bank, a land office or the vehicle registry will not transfer a deceased person’s property on a death certificate alone. An heir applies to the first-instance court for a certificate of heir, which states who the heirs are and the share each is called to take (Civil Code, Articles 996–998); that certificate is what the offices act on. Succession itself is in the Civil Code of 1960 — not in the Revised Family Code, which governs marriage and the common property a surviving spouse already owns half of.',
    sections: [
      {
        id: 'certificate',
        title: 'The certificate of heir',
        blocks: [
          p(
            'An heir applies to the court, which may ask for evidence of the death and of the relationship, may ask who else could be an heir, and may require security. Once issued and not annulled, the certificate establishes the holder’s standing as heir and the share they take.',
          ),
          p(
            'Until it is issued, accounts stay frozen and titles stay in the deceased’s name. This is the step families are caught out by, and the reason a bereavement stalls at a bank counter.',
          ),
        ],
      },
      {
        id: 'spouse',
        title: 'A surviving spouse: two questions, not one',
        blocks: [
          p('What a surviving spouse takes is two separate questions, and they are usually answered as though they were one.'),
          ul(
            'Common property. What the couple built during the marriage is common property under the Revised Family Code (Proclamation No. 213/2000). The spouse’s half is already theirs: it is not inherited, and it is not part of the estate.',
            'The estate. What is left — the deceased’s half of the common property, and their personal property — passes by succession under the Civil Code.',
          ),
          p(
            'Figures circulated online for a spouse’s share of the estate, such as a third or a half, cannot be traced to the Civil Code in the sources [[app]] has checked, so this page does not repeat them. Where that share decides something you are about to do, it is a question for a lawyer rather than for a search engine.',
          ),
        ],
      },
      {
        id: 'will',
        title: 'If there is a will',
        blocks: [
          p(
            'A will has to take one of the forms the Civil Code allows. A holograph will must be written entirely in the testator’s own hand and say that it is a will. A public will is made in the form the code sets out, before witnesses. A page that was typed, printed and then signed is neither, and that is the commonest reason a will fails.',
          ),
          p('An oral will is allowed only in narrow circumstances, and for limited purposes.'),
        ],
      },
      {
        id: 'debts',
        title: 'The debts come with it',
        blocks: [p('An estate’s liabilities are settled from the estate before the heirs take anything. Accepting a succession is not only accepting property.')],
      },
    ],
    watch: [
      p(
        'Saying a surviving spouse “inherits half”. Half the common property is already the spouse’s under the Revised Family Code. That is not inheritance, and it is a different question from what the spouse takes from the estate.',
      ),
      p('Answering succession questions out of the Revised Family Code. It governs marriage and common property; the order of heirs and the certificate of heir are in the Civil Code of 1960.'),
      p('Treating a typed, signed and witnessed page as a holograph will. A holograph will has to be entirely in the testator’s handwriting; anything else has to meet the requirements for a public will.'),
      p('Expecting a bank to act on a death certificate. The certificate of heir from the court is what offices act on.'),
    ],
    faqs: [
      {
        q: 'What do you need to claim an inheritance in Ethiopia?',
        a: 'A certificate of heir from the first-instance court. It names the heirs and the share each takes, and banks, land offices and the vehicle registry act on it. A death certificate on its own is not enough.',
      },
      {
        q: 'Does the Revised Family Code decide who inherits in Ethiopia?',
        a: 'No. The Revised Family Code (Proclamation No. 213/2000) governs marriage and the couple’s common property. Succession — who the heirs are, and the certificate of heir — is in the Civil Code of 1960, Articles 996 onwards.',
      },
      {
        q: 'Is a typed will valid in Ethiopia?',
        a: 'Not as a holograph will, which must be written entirely in the testator’s own hand and state that it is a will. A typed will has to meet the Civil Code’s requirements for a public will instead, which involve form and witnesses.',
      },
    ],
    sources:
      'Civil Code (Proclamation No. 165/1960): Articles 996–998 on the certificate of heir, and the Book on successions. Revised Family Code (Proclamation No. 213/2000) on marriage and common property.',
  },
}
