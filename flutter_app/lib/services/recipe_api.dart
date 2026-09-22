import 'dart:convert';
import 'package:http/http.dart' as http;

class RecipeApiService {
  static const String _defaultUrl = 'http://localhost:5000/api';
  static const String baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: _defaultUrl);

  static Future<List<dynamic>> getRecipes({String? category, String? search}) async {
    try {
      final uri = Uri.parse('$baseUrl/recipes').replace(queryParameters: {
        if (category != null && category != 'All Recipes' && category != '🔥 All Recipes') 'category': category,
        if (search != null && search.isNotEmpty) 'search': search,
      });
      final res = await http.get(uri);
      if (res.statusCode == 200) {
        final data = json.decode(res.body);
        return data['data'] ?? [];
      }
    } catch (e) {
      print('RecipeApiService Error: $e');
    }
    return [];
  }

  static Future<Map<String, dynamic>?> generateRecipe(List<String> ingredients) async {
    try {
      final res = await http.post(
        Uri.parse('$baseUrl/generate-recipe'),
        headers: {'Content-Type': 'application/json'},
        body: json.encode({'ingredients': ingredients}),
      );
      if (res.statusCode == 200) {
        final data = json.decode(res.body);
        return data['data'];
      }
    } catch (e) {
      print('RecipeApiService Error: $e');
    }
    return null;
  }

  static Future<List<dynamic>> getSavedRecipes() async {
    try {
      final res = await http.get(Uri.parse('$baseUrl/saved'));
      if (res.statusCode == 200) {
        final data = json.decode(res.body);
        return data['data'] ?? [];
      }
    } catch (e) {
      print('RecipeApiService Error: $e');
    }
    return [];
  }

  static Future<bool> toggleSaveRecipe(String id) async {
    try {
      final res = await http.post(Uri.parse('$baseUrl/saved/$id'));
      if (res.statusCode == 200) {
        final data = json.decode(res.body);
        return data['isSaved'] ?? false;
      }
    } catch (e) {
      print('RecipeApiService Error: $e');
    }
    return false;
  }
}
