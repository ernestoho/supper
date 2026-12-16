import type { ImageSourcePropType } from 'react-native';
import type { ItemId } from '../domain/model';
export const photos: Record<ItemId | 'hero', ImageSourcePropType> = {
  hero: require('../../assets/food/hero.jpg'),
  margherita: require('../../assets/food/margherita.jpg'),
  pepperoni: require('../../assets/food/pepperoni.jpg'),
  mushroom: require('../../assets/food/mushroom.jpg'),
  caesar: require('../../assets/food/caesar.jpg'),
  tiramisu: require('../../assets/food/tiramisu.jpg'),
  lemonade: require('../../assets/food/lemonade.jpg'),
};
