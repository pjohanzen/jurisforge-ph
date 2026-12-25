import type { ExamQuestion } from "@/types/exam";

const CUTOFF_LABEL = "June 30, 2026 SC Bar Cut-Off";

export const criminalExtraQuestions: ExamQuestion[] = [
  {
    id: "criminal-004",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Criminal Law I · Felonies & Mistake of Fact",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "1L_FOUNDATION",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Art. 3 & U.S. v. Ah Chong (15 Phil. 488)",
    timeLimitSeconds: 720,
    factPattern:
      "Roberto worked as a caretaker at an isolated warehouse in Bulacan that had been broken into twice that month. One stormy midnight, he bolted the wooden door and placed a steel crowbar beside his cot because the perimeter lights were out. Awakened by violent pounding and scraping at the door, Roberto shouted twice in Tagalog, 'Who is there? Do not enter or I will strike!' Hearing only muffled groans and seeing the door forced open by a dark figure lunging toward his cot, Roberto swung the crowbar once at the intruder's head, fatally injuring him. When the backup generator restored the lights seconds later, Roberto was horrified to discover that the figure was his mute cousin, Ernesto, who had sought shelter from the storm and did not hear the warning over the thunder.",
    questionPrompt:
      "Should Roberto be held criminally liable for homicide? Explain.",
    suggestedAnswer:
      "No, Roberto should not be held criminally liable for homicide because his act is excused by mistake of fact. Under Article 3 of the Revised Penal Code, intentional felonies require criminal intent (dolo), and under the doctrine of ignorantia facti excusat established in U.S. v. Ah Chong (G.R. No. L-5272, March 19, 1910, 15 Phil. 488), a mistake of fact showing that the act proceeded from no evil in the mind relieves the actor of criminal liability, provided always there is no fault or negligence on his part, because the guilt of the accused must depend on the circumstances as they appeared to him. Here, given the recent break-ins, the darkness, and the violent forcing of the bolted door despite his repeated verbal warnings, Roberto honestly and reasonably believed he was repelling an unlawful nocturnal intruder in lawful self-defense, and he had no time or opportunity to verify Ernesto's identity before the figure lunged at him. Since his misapprehension of the facts was free from negligence and negates malice, Roberto is acquitted of homicide.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code, Art. 3",
        summary:
          "Intentional felonies require freedom, intelligence, and criminal intent (dolo); absence of malice negates criminal liability.",
      },
      {
        citation: "U.S. v. Ah Chong (G.R. No. L-5272, March 19, 1910, 15 Phil. 488)",
        summary:
          "A mistake of fact showing the act proceeded from no evil intent relieves the actor of criminal liability, provided there is no fault or negligence on his part; guilt depends on the circumstances as they appeared to the accused.",
      },
    ],
    materialFacts: [
      "warehouse had been broken into twice that month and perimeter lights were out",
      "Roberto bolted the door and shouted two clear warnings before striking",
      "dark figure forced the door open and lunged toward Roberto's cot",
      "victim turned out to be Roberto's mute cousin seeking shelter from the storm",
    ],
  },
  {
    id: "criminal-005",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Criminal Law I · Impossible Crime",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "1L_FOUNDATION",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Arts. 4(2) & 59; Intod v. Court of Appeals",
    timeLimitSeconds: 720,
    factPattern:
      "Bitter over a failed land deal in Cavite, Mateo resolved to kill his estranged business partner, Victor. Late one evening, Mateo scaled the wall of Victor's residence, crept into the dimly lit bedroom, and saw Victor lying motionless under a blanket. Standing three feet away, Mateo fired three shots from a .38-caliber revolver directly into Victor's chest and fled. An autopsy performed the next morning conclusively established that Victor had died of a massive heart attack at least two hours before Mateo entered the house, and that the gunshot wounds were inflicted post-mortem. The public prosecutor filed an Information against Mateo for murder, while Mateo's counsel moved to quash on the ground that one cannot murder a corpse.",
    questionPrompt:
      "May Mateo be held criminally liable for any offense under the Revised Penal Code? Explain.",
    suggestedAnswer:
      "Yes, Mateo is criminally liable for an impossible crime under Article 4(2) of the Revised Penal Code, not for murder in any stage. Under Article 4, paragraph 2 of the Revised Penal Code, criminal liability is incurred by any person performing an act which would be an offense against persons or property, were it not for the inherent impossibility of its accomplishment or on account of the employment of inadequate or ineffectual means. Intod v. Court of Appeals (G.R. No. 103119, October 21, 1992) explains that the inherent impossibility may be legal or factual, and it classifies the killing of a person already dead as a legal impossibility, while factual impossibility arises when extraneous circumstances unknown to the actor prevent consummation. Here, Mateo acted with clear evil intent to kill Victor, an offense against persons, but killing was inherently impossible because Victor had already died of a heart attack two hours earlier. Consequently, while Mateo cannot be convicted of murder, he is criminally liable for an impossible crime under Article 4(2), punishable under Article 59 of the Revised Penal Code.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code, Art. 4(2) & Art. 59",
        summary:
          "Performing an act with evil intent that would be a crime against persons or property, save for inherent impossibility of accomplishment, constitutes an impossible crime.",
      },
      {
        citation: "Intod v. Court of Appeals (G.R. No. 103119, Oct. 21, 1992)",
        summary:
          "Impossibility under Art. 4(2) may be legal or factual. Killing a person already dead is a legal impossibility; firing at an empty room where the victim was thought to be is a factual impossibility. Both give rise to an impossible crime, not attempted murder.",
      },
    ],
    materialFacts: [
      "Mateo intended to kill Victor and scaled the wall of Victor's house at night",
      "Mateo fired three shots at close range into Victor's motionless body",
      "autopsy proved Victor died of a heart attack at least two hours earlier",
      "defense moved to quash the murder charge because one cannot kill a corpse",
    ],
  },
  {
    id: "criminal-006",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Criminal Law I · Stages of Execution (Attempted vs. Frustrated Homicide)",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Art. 6; Palaganas v. People & Serrano v. People",
    timeLimitSeconds: 720,
    factPattern:
      "Following a heated altercation over a tricycle boundary in Caloocan City, Marco pulled out a kitchen knife and shouted, 'I will kill you today!' before lunging at Noel. Marco thrust the knife toward Noel's chest, but Noel twisted his torso and raised his left forearm to parry the blow, resulting in a four-inch laceration on his left forearm. Before Marco could deliver a second thrust, two barangay tanods tackled him from behind and disarmed him. The medico-legal officer testified at trial that Noel's forearm wound was superficial, did not injure any major artery or vital organ, and would heal within ten days even without surgical intervention. The Regional Trial Court convicted Marco of frustrated homicide, reasoning that Marco had already executed his intended stabbing act.",
    questionPrompt:
      "Was the Regional Trial Court correct in convicting Marco of frustrated homicide? Explain.",
    suggestedAnswer:
      "No, the Regional Trial Court erred; Marco is liable only for attempted homicide. Under Article 6 of the Revised Penal Code, a felony is frustrated when the offender performs all the acts of execution which would produce the felony as a consequence, but which nevertheless do not produce it by reason of causes independent of the will of the perpetrator; it is merely attempted when the offender commences the commission of a felony directly by overt acts but does not perform all the acts of execution by reason of some cause or accident other than his own spontaneous desistance. In Palaganas v. People (G.R. No. 165483, September 12, 2006) and Serrano v. People (G.R. No. 175023, July 5, 2010), the Supreme Court explained that where the accused intended to kill and the victim sustained a fatal or mortal wound but survived because of timely medical assistance, the crime is frustrated homicide, while a non-fatal wound that could not cause death makes the crime only attempted. Here, although Marco's intent to kill was manifest from his words and use of a deadly weapon aimed at Noel's chest, the resulting forearm laceration was superficial and non-mortal, and the barangay tanods prevented him from delivering a fatal blow. Because Marco did not inflict a mortal wound and was stopped before performing all the acts of execution, he is guilty only of attempted homicide.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code, Art. 6",
        summary:
          "Frustrated felonies require performance of all acts of execution that would produce the crime; attempted felonies stop short of all acts of execution due to an outside cause.",
      },
      {
        citation: "Palaganas v. People (G.R. No. 165483, Sept. 12, 2006) & Serrano v. People (G.R. No. 175023, July 5, 2010)",
        summary:
          "In crimes against persons, a mortal wound is indispensable for frustrated homicide; a non-mortal wound with intent to kill constitutes only attempted homicide.",
      },
    ],
    materialFacts: [
      "Marco shouted 'I will kill you today!' and lunged at Noel's chest with a knife",
      "Noel parried the thrust and sustained only a four-inch forearm laceration",
      "barangay tanods tackled and disarmed Marco before a second thrust",
      "medico-legal testified the wound was superficial and would heal without surgery",
    ],
  },
  {
    id: "criminal-007",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Criminal Law I · Exempting Circumstance of Minority & Discernment",
    yearLevel: "1L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "R.A. No. 9344 Sec. 6 (as amended by R.A. No. 10630)",
    timeLimitSeconds: 720,
    factPattern:
      "On a Friday night in Iloilo City, fourteen-year-old Carlo and sixteen-year-old Junjun broke into a closed convenience store to steal cash from the register. Junjun brought a metal bolt cutter, disabled the store's exterior security camera, and instructed Carlo to act as a lookout outside while Junjun pried open the back door and took PHP 40,000.00 from the cash drawer. When police arrived after a silent alarm triggered, Junjun hid the stolen cash inside a drainage pipe and told the officers that he was merely waiting for his cousin. Both minors were charged with robbery, and during trial the prosecution presented evidence of their coordinated conduct and Junjun's attempts to conceal the crime. Defense counsel argued that both Carlo and Junjun are completely exempt from criminal liability because both are below eighteen years of age.",
    questionPrompt:
      "Is defense counsel's argument correct with respect to both Carlo and Junjun? Explain.",
    suggestedAnswer:
      "No, defense counsel's argument is correct only as to Carlo, but incorrect as to Junjun. Under Section 6 of Republic Act No. 9344 (Juvenile Justice and Welfare Act of 2006), as amended by R.A. No. 10630, a child fifteen (15) years of age or under at the time of the commission of the offense is absolutely exempt from criminal liability, although he shall be subjected to an intervention program and his civil liability remains. In contrast, a child above fifteen (15) years but below eighteen (18) years of age is exempt from criminal liability only if he acted without discernment; if he acted with discernment, he shall be held criminally liable. Discernment is the mental capacity to understand the difference between right and wrong; it is never presumed and must be specifically proved by the prosecution from the minor's appearance, attitude, comportment and behavior before, during and after the act (CICL XXX v. People, G.R. No. 237334, August 14, 2019). A child who acted with discernment remains subject to appropriate diversion or suspended sentence proceedings. Here, Carlo, being 14 years old, is exempt from criminal liability regardless of discernment. However, Junjun, being 16 years old, clearly acted with discernment when he brought a bolt cutter, disabled the CCTV, assigned a lookout, hid the cash in a drainage pipe, and lied to police; these facts, once proved by the prosecution, establish discernment, so Junjun is not exempt from criminal liability.",
    controllingDoctrines: [
      {
        citation: "R.A. No. 9344, Sec. 6 (as amended by R.A. No. 10630)",
        summary:
          "Children 15 years old and below are absolutely exempt from criminal liability; those above 15 but below 18 are exempt only if they acted without discernment.",
      },
      {
        citation: "CICL XXX v. People (G.R. No. 237334, Aug. 14, 2019)",
        summary:
          "Discernment of a minor above 15 is not presumed; the prosecution must prove it as a separate circumstance, from the minor's appearance, attitude, comportment and behavior before, during and after the act. The Court acquitted for failure to prove it.",
      },
    ],
    materialFacts: [
      "Carlo was 14 years old and Junjun was 16 years old during the break-in",
      "Junjun brought a bolt cutter, disabled the exterior security camera, and posted Carlo as lookout",
      "Junjun pried open the back door and took PHP 40,000.00 from the cash drawer",
      "Junjun hid the stolen cash in a drainage pipe and lied to responding police",
    ],
  },
  {
    id: "criminal-008",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Criminal Law I · Implied Conspiracy & Collective Criminal Liability",
    yearLevel: "1L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Arts. 8 & 17; People v. Jesalva",
    timeLimitSeconds: 720,
    factPattern:
      "After losing a basketball bet in Pasig City, Arnel, Bogs, and Dennis confronted the opposing team's captain, Paolo, outside the covered court. Without any prior meeting or spoken agreement among the three, Arnel suddenly grabbed Paolo's arms from behind and pinned them tightly while Dennis stood directly in front of the alley exit, blocking Paolo's teammates from approaching. Seizing the opportunity, Bogs drew a fan knife and stabbed Paolo twice in the abdomen, causing Paolo's death minutes later, after which all three ran away together in the same direction. Charged with homicide, Arnel and Dennis claimed they could not be held liable as principals because there was no proof of any prior agreement to kill Paolo and only Bogs wielded the knife.",
    questionPrompt:
      "Should Arnel and Dennis be held liable as principals in the killing of Paolo? Explain.",
    suggestedAnswer:
      "Yes, Arnel and Dennis should be held liable as co-principals in the killing of Paolo under the doctrine of implied conspiracy. Under Article 8 of the Revised Penal Code, conspiracy exists when two or more persons come to an agreement concerning the commission of a felony and decide to commit it; direct proof of a previous agreement is not essential because conspiracy may be deduced from the acts of the accused before, during and after the commission of the crime showing a common purpose, although simultaneous attack alone is not enough and the assailants must be animated by one and the same purpose (People v. Jesalva, G.R. No. 227306, June 19, 2017, where the Court found conspiracy NOT proven and acquitted). Once conspiracy is established, the act of one is the act of all, and every conspirator becomes collectively liable as a principal regardless of the extent of his individual participation or who delivered the fatal blow. Here, Arnel's act of pinning Paolo's arms, Dennis's act of blocking Paolo's teammates from intervening, Bogs's immediate stabbing of Paolo, and their flight together are not merely simultaneous but complementary parts of one plan to subdue and kill Paolo, which establishes implied conspiracy. Therefore, Arnel and Dennis are equally liable as principals for homicide.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code, Arts. 8 & 17",
        summary:
          "Conspiracy exists when two or more persons unite in a common criminal design; in a conspiracy, all conspirators are liable as principals.",
      },
      {
        citation: "People v. Jesalva (G.R. No. 227306, June 19, 2017)",
        summary:
          "Conspiracy must be proved beyond reasonable doubt but need not be shown by direct proof; it may be deduced from acts before, during and after the crime. Mere simultaneity is not enough: the assailants must share one purpose. Conspiracy was held not proven on the facts.",
      },
    ],
    materialFacts: [
      "Arnel, Bogs, and Dennis confronted Paolo after losing a basketball bet",
      "Arnel pinned Paolo's arms from behind while Dennis blocked Paolo's teammates",
      "Bogs immediately stabbed Paolo twice in the abdomen, causing his death",
      "all three fled together in the same direction despite no prior spoken agreement",
    ],
  },
  {
    id: "criminal-009",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Criminal Law II · Murder vs. Homicide (Treachery at Inception)",
    yearLevel: "2L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Arts. 14(16), 248 & 249; People v. Cañete",
    timeLimitSeconds: 720,
    factPattern:
      "During a neighborhood fiesta in Bacolod City, Tomas and Ramon engaged in a loud, face-to-face shouting match over an unpaid debt that lasted for five minutes. Ramon shoved Tomas's shoulder and dared him to fight, prompting Tomas to pull a lead pipe from his waist and swing it at Ramon's head, knocking Ramon flat on his back. As Ramon lay dazed and defenseless on the pavement trying to cover his face, Tomas stepped over him and struck his skull three more times, killing him instantly. The prosecution charged Tomas with murder, arguing that the fatal blows were delivered while Ramon was already supine and utterly unable to defend himself. Tomas contended that he can only be convicted of homicide.",
    questionPrompt:
      "Is Tomas liable for murder or only for homicide? Explain.",
    suggestedAnswer:
      "Tomas is liable only for homicide, not murder, because treachery did not attend the inception of the attack. Under Article 14, paragraph 16 in relation to Article 248 of the Revised Penal Code, treachery (alevosia) qualifies a killing to murder only when two requisites concur: (1) the employment of means of execution that gives the victim no opportunity to defend himself or retaliate, and (2) the deliberate and conscious adoption of such means. Both elements must be proved by clear and convincing evidence; a sudden attack is not enough without proof that the means were deliberately adopted (People v. Enriquez, Jr., G.R. No. 238171, June 19, 2019, where murder was reduced to homicide). In People v. Cañete (G.R. No. L-19233, February 5, 1923), the Court held that where the assault was not treacherous in its inception and was continuous, the crime is homicide even though the accused took advantage of the victim's fall to deliver the fatal blow. A prior altercation negates treachery insofar as it forewarned the victim of the danger (People v. Patricio, G.R. No. 271154, February 24, 2025). Here, the assault began during a five-minute face-to-face shouting match in which Ramon even shoved Tomas and dared him to fight, negating any surprise or conscious adoption of treacherous means at the start. Accordingly, Tomas is guilty only of homicide under Article 249 of the Revised Penal Code.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code, Arts. 14(16), 248 & 249",
        summary:
          "Treachery qualifies killing to murder only when the offender consciously adopts means depriving the victim of any chance to defend himself.",
      },
      {
        citation: "People v. Cañete (G.R. No. L-19233, Feb. 5, 1923); People v. Enriquez, Jr. (G.R. No. 238171, June 19, 2019)",
        summary:
          "An assault not treacherous at its inception and continuous until death is homicide, even if the final blow is struck after the victim falls (Cañete). Treachery requires proof that the means were deliberately adopted; suddenness alone does not suffice (Enriquez).",
      },
    ],
    materialFacts: [
      "Tomas and Ramon had a five-minute face-to-face shouting match over a debt",
      "Ramon shoved Tomas and dared him to fight before Tomas drew a lead pipe",
      "Tomas knocked Ramon down and continuously struck his skull three more times",
      "prosecution charged murder solely because Ramon was defenseless while on the ground",
    ],
  },
  {
    id: "criminal-010",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Criminal Law II · Special Complex Crime of Robbery with Homicide",
    yearLevel: "2L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Art. 294(1); People v. De Jesus & People v. Labagala",
    timeLimitSeconds: 720,
    factPattern:
      "Armed with a pistol, Greg and Lito entered a pawnshop in Quezon City intending to empty its vault. While Lito forced the cashier to hand over jewelry worth PHP 500,000.00 at gunpoint, the store's security guard, Mang Ben, drew his service firearm to stop them. Greg immediately fired at Mang Ben, killing him on the spot, and as Greg and Lito bolted out the glass door with the sack of jewelry, a stray bullet from Greg's warning shot also struck and killed a passing street vendor outside. The City Prosecutor filed three separate Informations against Greg and Lito: one for robbery, one for murder for Mang Ben's death, and another for homicide for the street vendor's death.",
    questionPrompt:
      "Was the City Prosecutor correct in filing three separate Informations against Greg and Lito? Explain.",
    suggestedAnswer:
      "No, the City Prosecutor erred in filing three separate Informations because Greg and Lito committed only one indivisible special complex crime of robbery with homicide. Under Article 294, paragraph 1 of the Revised Penal Code, robbery with homicide is committed when the offender's primary criminal design is to rob, and by reason or on the occasion of the robbery, a killing occurs—whether to facilitate the robbery, overcome resistance, or ensure escape. As held in People v. De Jesus (G.R. No. 134815, May 27, 2004), all the felonies committed by reason of or on the occasion of the robbery are integrated into one indivisible felony of robbery with homicide, and the word 'homicide' is used in its generic sense, so that it includes murder; People v. Labagala (G.R. No. 221427, July 30, 2018) reiterates the generic sense and that all principals in the robbery are liable as principals of robbery with homicide. Separate Informations for the killings therefore cannot stand, whether the person killed is a guard or a passer-by. Here, Greg and Lito's original intent was to rob the pawnshop, and both Mang Ben's death and the street vendor's death occurred on the occasion of the robbery and their escape. Thus, only a single Information for robbery with homicide should have been filed.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code, Art. 294(1)",
        summary:
          "When homicide is committed by reason or on occasion of robbery, the offense is the single indivisible special complex crime of robbery with homicide.",
      },
      {
        citation: "People v. De Jesus (G.R. No. 134815, May 27, 2004) & People v. Labagala (G.R. No. 221427, July 30, 2018)",
        summary:
          "All felonies committed by reason or on the occasion of the robbery are integrated into one indivisible robbery with homicide; 'homicide' is used in its generic sense, and all principals in the robbery are principals of the complex crime.",
      },
    ],
    materialFacts: [
      "Greg and Lito entered the pawnshop with the original intent to steal from the vault",
      "Lito took PHP 500,000.00 worth of jewelry while Greg fatally shot the security guard",
      "during their escape, Greg's warning shot accidentally killed a passing street vendor",
      "prosecutor filed three separate Informations for robbery, murder, and homicide",
    ],
  },
  {
    id: "criminal-011",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Criminal Law II · Kidnapping & Serious Illegal Detention vs. Grave Coercion",
    yearLevel: "2L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Arts. 267 & 286; People v. Castro",
    timeLimitSeconds: 720,
    factPattern:
      "Furious that his former supplier, Mario, had failed to deliver paid construction materials worth PHP 300,000.00, businessman Arturo and two armed bodyguards intercepted Mario at a parking lot in Pampanga and forced him at gunpoint into the back of Arturo's SUV. They drove Mario to Arturo's fenced warehouse, tied him to a steel chair inside a padlocked storage room, and took his mobile phone. Arturo then called Mario's wife and declared that Mario would not be released until she transferred PHP 300,000.00 to Arturo's bank account to settle Mario's overdue business debt. Police raided the warehouse twenty hours later and rescued Mario. Charged with kidnapping for ransom, Arturo argued that he had no intent to kidnap or extort ransom because he was merely compelling Mario to pay a legitimate, documented debt, making him liable at most for grave coercion.",
    questionPrompt:
      "Is Arturo's defense that he is liable only for grave coercion meritorious? Explain.",
    suggestedAnswer:
      "No, Arturo's defense is without merit; he is liable for kidnapping and serious illegal detention for ransom under Article 267 of the Revised Penal Code. Under Article 267, the essence of kidnapping and serious illegal detention is the actual deprivation of the victim's liberty coupled with indubitable proof of the accused's intent to deprive the victim of liberty, and the crime is qualified when committed for the purpose of extorting ransom. In People v. Castro (G.R. No. 132726, July 23, 2002), the Supreme Court held that a detention made merely to compel the victim to pay his debt does not exonerate the accused from kidnapping, adopting the ruling that 'ransom' means money, price, or consideration paid or demanded for the redemption of a captured person, so that a demand for money as a condition for release is kidnapping for ransom whatever other motive the accused may have had. Here, Arturo and his armed men forcibly abducted Mario, tied him inside a padlocked room for twenty hours, and conditioned his release on the payment of PHP 300,000.00. Hence, Arturo is guilty of kidnapping and serious illegal detention for ransom, not grave coercion.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code, Art. 267 vs. Art. 286",
        summary:
          "Actual deprivation of liberty with intent to detain constitutes kidnapping and serious illegal detention, not mere grave coercion.",
      },
      {
        citation: "People v. Castro (G.R. No. 132726, July 23, 2002)",
        summary:
          "Detaining a victim to compel payment of his debt is still kidnapping for ransom; ransom is money, price or consideration demanded for the release of a captured person.",
      },
    ],
    materialFacts: [
      "Arturo and armed bodyguards forced Mario at gunpoint into an SUV",
      "Mario was tied to a chair inside a padlocked warehouse room for twenty hours",
      "Arturo demanded PHP 300,000.00 from Mario's wife as a condition for Mario's release",
      "Arturo claimed he was only collecting a legitimate debt and committed grave coercion",
    ],
  },
  {
    id: "criminal-012",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Special Penal Laws · Comprehensive Dangerous Drugs Act (Chain of Custody)",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "R.A. No. 9165 Sec. 21 (as amended by R.A. 10640); Nisperos v. People",
    timeLimitSeconds: 720,
    factPattern:
      "Acting on a confidential tip, police officers conducted a buy-bust operation in a busy barangay in Cebu City and arrested Joel after he allegedly handed a poseur-buyer one heat-sealed plastic sachet containing 0.15 grams of white crystalline substance later confirmed as shabu. Because a crowd of onlookers had begun to gather, the arresting officer placed the unmarked sachet inside his pants pocket and drove Joel to the police station three kilometers away. At the station, the officer marked and photographed the sachet in the presence of only a barangay kagawad; no representative from the National Prosecution Service or the media attended, and the officer testified only that 'none was available at that hour' without detailing any earnest efforts made to secure their presence. The trial court convicted Joel of illegal sale of dangerous drugs, ruling that the seized sachet was sufficiently identified in court.",
    questionPrompt:
      "Should Joel's conviction be upheld on appeal? Explain.",
    suggestedAnswer:
      "No, Joel's conviction must be reversed and he must be acquitted due to the prosecution's unjustified breach of the chain of custody rule. Under Section 21 of Republic Act No. 9165, as amended by R.A. No. 10640, the apprehending team must, immediately after seizure and confiscation, inventory and photograph the seized drugs in the presence of the accused and two insulating witnesses: (1) an elected public official, and (2) a representative of the National Prosecution Service (NPS) or the media; for warrantless seizures the inventory may be done at the nearest police station if that is practicable. Under the guidelines in Nisperos v. People (G.R. No. 250927, November 29, 2022), marking must be done immediately upon confiscation, at the place of confiscation, and in the presence of the offender. People v. Lim (G.R. No. 231989, September 4, 2018) requires the prosecution to show earnest efforts to secure the required witnesses; a bare statement that they were unavailable is not enough. Non-compliance with Section 21 may be excused under the saving clause only when the prosecution both proves justifiable grounds—including genuine, earnest efforts exerted to secure the missing witness—and demonstrates that the integrity and evidentiary value of the corpus delicti were properly preserved. Here, the officer did not mark the minuscule sachet (0.15 grams) at the place of seizure but kept it unmarked in his pocket, which breaks the first link of custody, and the officer's bare, unsubstantiated claim that 'none was available at that hour' fails to justify the absence of an NPS or media representative. Consequently, reasonable doubt exists as to the integrity of the corpus delicti, warranting Joel's acquittal.",
    controllingDoctrines: [
      {
        citation: "R.A. No. 9165, Sec. 21 (as amended by R.A. No. 10640)",
        summary:
          "Requires inventory and photographing of seized drugs immediately after seizure in the presence of the accused, an elected public official, and an NPS or media representative (at the nearest police station, if practicable, for warrantless seizures); non-compliance is excused only on justifiable grounds with integrity of the items preserved.",
      },
      {
        citation: "People v. Lim (G.R. No. 231989, Sept. 4, 2018) & Nisperos v. People (G.R. No. 250927, Nov. 29, 2022)",
        summary:
          "The prosecution must prove earnest efforts to secure the required witnesses (Lim). Marking must be done immediately, at the place of confiscation, in the offender's presence; belated marking and inventory compromised the corpus delicti and led to acquittal (Nisperos).",
      },
    ],
    materialFacts: [
      "seized item was a minuscule 0.15-gram sachet of suspected shabu",
      "arresting officer placed the unmarked sachet in his pocket and drove 3 km to the station",
      "only a barangay kagawad witnessed the inventory; no NPS or media representative attended",
      "officer merely claimed 'none was available at that hour' without proving earnest efforts",
    ],
  },
  {
    id: "criminal-013",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Special Penal Laws · Anti-VAWC (R.A. 9262) Former Dating Partner",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "R.A. No. 9262 Secs. 3 & 5; Ang v. CA & Araza v. People",
    timeLimitSeconds: 720,
    factPattern:
      "Clara and Rafael were in an exclusive romantic dating relationship for two years in Davao City, though they never lived together nor had a child. When Clara ended the relationship, Rafael refused to accept the breakup and began sending her daily threatening text messages, repeatedly showing up uninvited at her workplace to scream insults accusing her of immorality in front of her colleagues, and posting edited intimate remarks about her on public social media pages. Because of Rafael's relentless harassment, Clara suffered severe anxiety attacks diagnosed by a clinical psychologist and was forced to resign from her job, losing her sole source of income. When the public prosecutor filed a criminal Information against Rafael for committing acts of violence against Clara, Rafael moved to quash on the ground that he and Clara were never married, never cohabited, had no common child, and had already ended their relationship before the incidents occurred.",
    questionPrompt:
      "Should Rafael's motion to quash be granted? Explain.",
    suggestedAnswer:
      "No, Rafael's motion to quash should be denied because his acts are squarely punishable under Republic Act No. 9262 (Anti-Violence Against Women and Their Children Act of 2004). Under Section 3(a) of R.A. No. 9262, violence against women covers acts committed against a woman with whom the offender 'has or had a sexual or dating relationship,' and Section 3(e) defines a dating relationship as one where the parties live as husband and wife without marriage or are romantically involved over time and on a continuing basis. In Ang v. Court of Appeals (G.R. No. 182835, April 20, 2010), the Court applied the law to a relationship that had already ended and held that a dating relationship does not require sexual relations. Section 5(h) punishes conduct that alarms or causes substantial emotional or psychological distress, including stalking and any form of harassment, and Section 5(i) punishes causing mental or emotional anguish, public ridicule or humiliation, including repeated verbal and emotional abuse; Araza v. People (G.R. No. 247429, September 8, 2020) affirmed a Section 5(i) conviction where the victim's anguish was proved by her testimony and that of a psychiatrist. Here, Clara is a former dating partner protected by the statute, and Rafael's threatening messages, workplace humiliation, and online attacks directly caused her diagnosed severe anxiety and forced resignation, which the clinical psychologist can prove. Therefore, the facts charged constitute an offense under R.A. No. 9262, and the motion to quash must be denied.",
    controllingDoctrines: [
      {
        citation: "R.A. No. 9262, Secs. 3(a), 3(e), 5(h) & 5(i)",
        summary:
          "Punishes harassment causing substantial emotional distress and acts causing mental or emotional anguish, public ridicule or humiliation, committed against a woman with whom the offender has or had a sexual or dating relationship.",
      },
      {
        citation: "Ang v. Court of Appeals (G.R. No. 182835, April 20, 2010) & Araza v. People (G.R. No. 247429, Sept. 8, 2020)",
        summary:
          "A dating relationship that has ended is covered and need not involve sexual relations (Ang, under Sec. 5(h)). Mental or emotional anguish under Sec. 5(i) must be proved, and testimony of the victim and an expert sufficed (Araza).",
      },
    ],
    materialFacts: [
      "Clara and Rafael had a two-year exclusive romantic dating relationship without cohabitation or a child",
      "after Clara ended the relationship, Rafael sent threatening texts and humiliated her at work and online",
      "clinical psychologist diagnosed Clara with severe anxiety attacks due to the harassment",
      "harassment forced Clara to resign from her job, losing her sole source of income",
    ],
  },
];
