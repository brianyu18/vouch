export const PROMPT_CATS: Record<string, string[]> = {
  'About me':['My simple pleasures','I am weirdly good at','The way to my heart is','The hill I’ll die on','A perfect Saturday','I am proudest of','A small thing that makes my day','The song I ruin at karaoke'],
  'Dating':['What I’m looking for','We will get along if','First date, my pick','I will always say yes to','You should message me if','I’ll know it’s going well when','Teach me how to','Together we could'],
  'My crew says':['My friends would say','My warning label, by my friends','Ask my friends about the time I','The group chat calls me','My friends set me up because','The last thing we argued about','My crew’s one condition','Who approved this profile'],
  'Just for fun':['Two truths and a lie','Ask me about','Best thing I read lately','My most useless talent','The last thing I looked up','If we got stuck in an elevator','My villain origin story','Convince me that','A story I tell too often']
};
export const ALL_PROMPTS = Object.values(PROMPT_CATS).flat();
export const STICKERS = ['YES', 'next!', 'no notes', 'told you', 'hmm', 'so good'];
