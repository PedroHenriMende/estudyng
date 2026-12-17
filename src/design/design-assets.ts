const images=import.meta.glob<string>('./assets/*.webp',{eager:true,query:'?url',import:'default'});

export function designImage(name:string) {
  return images['./assets/'+name];
}
